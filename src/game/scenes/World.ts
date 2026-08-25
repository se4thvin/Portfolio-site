import * as Phaser from "phaser";

import { EventBus, type LightingState } from "../EventBus";
import { NPCS, SIGNPOST } from "../dialogue";
import { touchAxis } from "../input/touchAxis";
import { MAP_KEYS, type MapKey } from "../manifest";

type Facing = "down" | "left" | "up";
type Props = Record<string, string | number | boolean>;

const SPEED = 105;
const INTERACT_RADIUS = 46;

function readProps(o: Phaser.Types.Tilemaps.TiledObject): Props {
  const out: Props = {};
  for (const p of (o.properties ?? []) as { name: string; value: unknown }[]) {
    out[p.name] = p.value as string | number | boolean;
  }
  return out;
}

export class World extends Phaser.Scene {
  private mapKey: MapKey = "town";
  private spawnName = "start";
  private lighting: LightingState = "day";

  private player!: Phaser.Physics.Arcade.Sprite;
  private npcs: { id: string; sprite: Phaser.GameObjects.Sprite }[] = [];
  private prompt!: Phaser.GameObjects.Image;
  private nearest: string | null = null;

  private isTransitioning = false;
  private dialogueOpen = false;
  /**
   * Set when a dialogue closes. React's overlay handles the closing keypress
   * and clears dialogueOpen synchronously, but Phaser's own window listener
   * then processes the SAME keystroke — so without a lock the scene sees
   * "dialogue closed + E just pressed" and instantly reopens it.
   */
  private interactLockUntil = 0;
  private facing: Facing = "down";

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<"up" | "left" | "down" | "right", Phaser.Input.Keyboard.Key>;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyN!: Phaser.Input.Keyboard.Key;

  constructor() {
    super("World");
  }

  /** Field initialisers run once in the constructor, so per-entry state resets here. */
  init(data: { map?: MapKey; spawn?: string; state?: LightingState }) {
    this.mapKey = data.map ?? "town";
    this.spawnName = data.spawn ?? "start";
    this.lighting = data.state ?? (this.registry.get("lighting") as LightingState) ?? "day";
    this.isTransitioning = false;
    this.dialogueOpen = false;
    this.npcs = [];
    this.nearest = null;
  }

  private get texState() {
    return MAP_KEYS[this.mapKey].interior ? "interior" : this.lighting;
  }

  private tex(name: string) {
    return `${this.texState}:${name}`;
  }

  create() {
    const cfg = MAP_KEYS[this.mapKey];
    const map = this.make.tilemap({ key: `map-${this.mapKey}` });

    const tileset = map.addTilesetImage(cfg.tileset, this.tex(cfg.tiles));
    if (!tileset) {
      throw new Error(
        `tileset "${cfg.tileset}" not found in map-${this.mapKey} — name must match Tiled exactly`
      );
    }

    // Standard TilemapLayer, never the GPU layer (open issue #7317 renders
    // visible lines between tiles).
    const layers: Phaser.Tilemaps.TilemapLayer[] = [];
    for (const ld of map.layers) {
      const layer = map.createLayer(ld.name, tileset, 0, 0);
      // v4 dropped `| null` from the return type but still returns null at runtime.
      if (!layer) throw new Error(`layer "${ld.name}" missing from map-${this.mapKey}`);
      layer.setDepth(layers.length);
      layer.setCollisionByProperty({ collides: true });
      layers.push(layer as Phaser.Tilemaps.TilemapLayer);
    }

    this.buildStatics(map);
    this.spawnPlayer(map);
    for (const l of layers) this.physics.add.collider(this.player, l);
    this.buildCollision(map);
    this.buildNpcs(map);
    this.buildDoors(map);

    this.prompt = this.add
      .image(0, 0, "ui-prompt-interact")
      .setOrigin(0.5, 1)
      .setDepth(90000)
      .setVisible(false);
    this.prompt.setCrop(0, 0, 32, 32);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    cam.startFollow(this.player, true, 0.16, 0.16);
    cam.setDeadzone(56, 36);
    // Zoom stays exactly 1: v4 gates pixel rounding on Number.isInteger(zoom),
    // and the Scale Manager does the upscaling instead.
    cam.fadeIn(260, 0, 0, 0);

    this.bindInput();
    this.bindBus();
    this.emitHud();

    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __world?: World }).__world = this;
    }

    EventBus.emit("current-scene-ready", this);
  }

  // ─────────────────────────────────────────── construction

  private buildStatics(map: Phaser.Tilemaps.Tilemap) {
    const layer = map.getObjectLayer("Objects");
    for (const o of layer?.objects ?? []) {
      const p = readProps(o);
      if (!p.sprite) continue;
      const isArtifact = p.artifact === true;
      const key = isArtifact ? "artifacts" : this.tex(String(p.sprite));
      if (!this.textures.exists(key)) {
        console.warn(`[World] missing texture ${key}`);
        continue;
      }
      const s = this.add.sprite(
        (o.x ?? 0) + (o.width ?? 0) / 2,
        (o.y ?? 0) + (o.height ?? 0),
        key,
        isArtifact ? Number(p.frame ?? 0) : 0
      );
      // Origin at the ground contact line makes depth sorting, collision
      // authoring and Tiled placement all agree on the same anchor.
      s.setOrigin(0.5, 1);
      s.setDepth(s.y);
      if (isArtifact) {
        this.tweens.add({
          targets: s,
          y: s.y - 3,
          duration: 900,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
        });
      }
    }
  }

  private buildCollision(map: Phaser.Tilemaps.Tilemap) {
    const layer = map.getObjectLayer("Collision");
    const zones: Phaser.GameObjects.Zone[] = [];
    for (const o of layer?.objects ?? []) {
      const w = o.width ?? 0;
      const h = o.height ?? 0;
      const z = this.add.zone((o.x ?? 0) + w / 2, (o.y ?? 0) + h / 2, w, h);
      this.physics.add.existing(z, true);
      zones.push(z);
    }
    if (zones.length) this.physics.add.collider(this.player, zones);
  }

  private buildNpcs(map: Phaser.Tilemaps.Tilemap) {
    const layer = map.getObjectLayer("NPCs");
    for (const o of layer?.objects ?? []) {
      const p = readProps(o);
      const id = String(p.npc ?? o.name);
      const key = this.tex(`npc-${id}`);
      if (!this.textures.exists(key)) continue;
      const s = this.add.sprite((o.x ?? 0) + 16, (o.y ?? 0) + 32, key, 12);
      s.setOrigin(0.5, 1);
      s.setDepth(s.y);
      s.play(`${key}-idle-down`);
      this.npcs.push({ id, sprite: s });
    }
  }

  private buildDoors(map: Phaser.Tilemaps.Tilemap) {
    const layer = map.getObjectLayer("Doors");
    for (const o of layer?.objects ?? []) {
      const p = readProps(o);
      const w = o.width ?? 0;
      const h = o.height ?? 0;
      const z = this.add.zone((o.x ?? 0) + w / 2, (o.y ?? 0) + h / 2, w, h);
      this.physics.add.existing(z, true);
      this.physics.add.overlap(this.player, z, () => {
        this.goToMap(String(p.targetMap) as MapKey, String(p.targetSpawn));
      });
    }
  }

  private spawnPlayer(map: Phaser.Tilemaps.Tilemap) {
    const spawn =
      map.findObject("Spawns", (o) => o.name === this.spawnName) ??
      map.findObject("Spawns", () => true);
    const px = (spawn?.x ?? 100) + 16;
    const py = (spawn?.y ?? 100) + 32;

    this.player = this.physics.add.sprite(px, py, this.tex("player-sheet"), 12);
    this.player.setOrigin(0.5, 1);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    // setSize defaults center=true and OVERWRITES offset, so size must come first.
    // Feet box on a 32x64 frame: (32-20)/2 = 6 across, 64-16 = 48 down.
    body.setSize(20, 16);
    body.setOffset(6, 48);
    this.player.setDepth(this.player.y);
    this.player.play(`${this.tex("player-sheet")}-idle-down`);
  }

  // ─────────────────────────────────────────── input & bus

  private bindInput() {
    const kb = this.input.keyboard;
    if (!kb) throw new Error("keyboard plugin unavailable");
    const KC = Phaser.Input.Keyboard.KeyCodes;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys({
      up: KC.W,
      left: KC.A,
      down: KC.S,
      right: KC.D,
    }) as Record<"up" | "left" | "down" | "right", Phaser.Input.Keyboard.Key>;
    this.keyE = kb.addKey(KC.E);
    this.keyN = kb.addKey(KC.N);

    // Tab-switching mid-stride otherwise leaves a key stuck down forever.
    const blur = () => {
      kb.resetKeys();
      touchAxis.reset();
    };
    this.game.events.on(Phaser.Core.Events.BLUR, blur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, blur);
    });
  }

  private bindBus() {
    const onClose = () => {
      this.dialogueOpen = false;
      this.interactLockUntil = this.time.now + 250;
    };
    const onToggle = () => this.toggleLighting();
    EventBus.on("dialogue:close", onClose);
    EventBus.on("world:toggle-lighting", onToggle);
    EventBus.on("world:interact", this.tryInteract, this);

    // The EventBus is a module singleton — not owned by the Scene or the Game.
    // Without this, every listener leaks on each map transition.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.off("dialogue:close", onClose);
      EventBus.off("world:toggle-lighting", onToggle);
      EventBus.off("world:interact", this.tryInteract, this);
    });
  }

  private emitHud() {
    EventBus.emit("hud", {
      map: MAP_KEYS[this.mapKey].title,
      state: this.lighting,
      interior: MAP_KEYS[this.mapKey].interior,
    });
  }

  // ─────────────────────────────────────────── actions

  private toggleLighting() {
    if (MAP_KEYS[this.mapKey].interior || this.isTransitioning) return;
    this.lighting = this.lighting === "day" ? "night" : "day";
    this.registry.set("lighting", this.lighting);
    this.isTransitioning = true;
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start("World", {
        map: this.mapKey,
        spawn: this.spawnName,
        state: this.lighting,
      });
    });
    this.cameras.main.fadeOut(180, 0, 0, 0);
  }

  private goToMap(map: MapKey, spawn: string) {
    // Scene ops are queued and update() runs one more frame after start(),
    // which is the classic cause of a door firing twice.
    if (this.isTransitioning) return;
    this.isTransitioning = true;
    this.player.setVelocity(0, 0);
    this.player.anims.stop();
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start("World", { map, spawn, state: this.lighting });
    });
    this.cameras.main.fadeOut(240, 0, 0, 0);
  }

  private tryInteract() {
    if (this.dialogueOpen || this.isTransitioning) return;
    if (!this.nearest) return;
    const script = this.nearest === "__sign" ? SIGNPOST : NPCS[this.nearest];
    if (!script) return;
    this.dialogueOpen = true;
    this.player.setVelocity(0, 0);
    this.player.play(`${this.tex("player-sheet")}-idle-${this.facing}`, true);
    EventBus.emit("dialogue:open", {
      id: this.nearest,
      speaker: script.speaker,
      role: script.role,
      portrait: script.portrait,
      pages: script.pages,
    });
  }

  // ─────────────────────────────────────────── loop

  update() {
    if (this.isTransitioning) return;
    const body = this.player.body as Phaser.Physics.Arcade.Body;

    if (this.dialogueOpen) {
      body.velocity.set(0, 0);
    } else {
      const left =
        this.cursors.left.isDown || this.wasd.left.isDown || touchAxis.left;
      const right =
        this.cursors.right.isDown || this.wasd.right.isDown || touchAxis.right;
      const up = this.cursors.up.isDown || this.wasd.up.isDown || touchAxis.up;
      const down = this.cursors.down.isDown || this.wasd.down.isDown || touchAxis.down;

      // Opposing presses cancel, so holding both never jitters.
      const ax = right && !left ? 1 : left && !right ? -1 : 0;
      const ay = down && !up ? 1 : up && !down ? -1 : 0;

      body.velocity.set(ax, ay);
      if (ax || ay) body.velocity.normalize().scale(SPEED);

      const key = this.tex("player-sheet");
      if (ax || ay) {
        if (ax !== 0) {
          this.facing = "left";
          this.player.setFlipX(ax > 0);
        } else {
          this.facing = ay > 0 ? "down" : "up";
          this.player.setFlipX(false);
        }
        // ignoreIfPlaying — without it the sprite restarts on frame 0 every tick
        // and appears frozen.
        this.player.play(`${key}-walk-${this.facing}`, true);
      } else {
        this.player.play(`${key}-idle-${this.facing}`, true);
      }

      // JustDown is consuming — evaluate it once, never twice in a frame.
      const pressedE = Phaser.Input.Keyboard.JustDown(this.keyE);
      const pressedTouch = touchAxis.consumeInteract();
      if ((pressedE || pressedTouch) && this.time.now >= this.interactLockUntil) {
        this.tryInteract();
      }
      if (Phaser.Input.Keyboard.JustDown(this.keyN)) this.toggleLighting();
    }

    // Depth key is the ground contact line, which origin (0.5,1) makes equal to y.
    this.player.setDepth(this.player.y);

    // nearest interactable
    let best: string | null = null;
    let bestD = INTERACT_RADIUS;
    for (const n of this.npcs) {
      const d = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        n.sprite.x,
        n.sprite.y
      );
      if (d < bestD) {
        bestD = d;
        best = n.id;
      }
    }
    if (best !== this.nearest) {
      this.nearest = best;
      EventBus.emit("world:can-interact", best !== null);
    }
    const target = this.npcs.find((n) => n.id === best);
    if (target && !this.dialogueOpen) {
      this.prompt.setVisible(true);
      this.prompt.setPosition(target.sprite.x, target.sprite.y - 62);
    } else {
      this.prompt.setVisible(false);
    }
  }
}
