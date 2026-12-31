// Ties one game to the 3D world: builds the table, keeps scenery and living things in step with the simulation.
import { U } from './shaders.js';
import { Terrain } from './terrain.js';
import { Props } from './props.js';
import { Scenery } from './scenery.js';
import { Life } from './life.js';
import { Weather } from './weather.js';

export class View {
  constructor(stage, models, g) {
    this.stage = stage; this.models = models; this.g = g; g.s.civs.forEach((c, i) => U.uPal.value[i].set(c.color)); this.terrain = new Terrain(g.s, g.grid, stage.q); stage.scene.add(this.terrain.group); this.props = new Props(stage.scene, models); this.scenery = new Scenery(this); this.scenery.sync(true); this.life = new Life(this); this.weather = new Weather(this);
    stage.ground = (x, z) => Math.max(0, this.terrain.heightAt(x, z)); const T = this.terrain; stage.bounds = [T.x0 + 1.5, T.x1 - 1.5, T.z0 + 1.5, T.z1 - 0.5]; stage.maxD = Math.max(30, T.w * 0.95); this.mark = null; this.sync(true);
  }
  /** Call after commands and turns. */
  sync(instant) {
    const g = this.g; if (this.fv !== g.fogVer || instant) { this.fv = g.fogVer; this.terrain.setExplored(1 << g.pl, instant); } if (this.mv !== g.mapVer || this.sv !== g.stamp || instant) { this.mv = g.mapVer; this.sv = g.stamp; this.scenery.sync(instant); this.terrain.setTiles(g.pl); if (this.mark) this.terrain.highlight(this.mark); this.life.sync(instant); }
    U.uLit.value = g.me.tech.electricity ? 1 : 0;
  }
  highlight(map) { this.mark = map; this.terrain.highlight(map); }
  event(e) { this.life.event(e); }
  update(dt) { this.terrain.update(dt); this.weather.update(dt); this.life.update(dt); this.props.cull(this.stage); }
  heightAt(x, z) { return this.terrain.heightAt(x, z); }
  tileAt(px, py) { const p = this.stage.pick(px, py, (x, z) => (this.terrain.shown(x, z) ? this.terrain.heightAt(x, z) : 0.1)); return p ? this.g.grid.at(p[0], p[1]) : -1; }
  dispose() { this.weather.dispose(); this.life.dispose(); this.props.dispose(); this.terrain.group.removeFromParent(); this.terrain.dispose(); }
}
