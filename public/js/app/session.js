// 게임 한 판의 진행자. 화면은 LocalSession 이든 RemoteSession 이든 똑같이 다룸
//   onBatch({events, view})  act(seat, action)  done()  mine: 이 기기에서 조작하는 좌석들
import { create, apply, actor, publicView } from '../game/engine.js';
import { choose } from '../game/ai.js';

export class LocalSession {
  constructor({ seats, state = null, log = [] }) {
    this.kind = 'local'; this.log = log; if (state) { this.state = state; this.seats = state.seats; } else { this.seats = seats; const r = create({ seats }); this.state = r.state; this.first = r.events; }
    this.mine = this.seats.map((s, i) => s.kind === 'human' ? i : -1).filter(i => i >= 0);
  }
  start(cb) { this.cb = cb; cb({ events: this.first || [], view: publicView(this.state), fresh: !!this.first }); }
  act(seat, a) { const ev = apply(this.state, seat, a); this.cb({ events: ev, view: publicView(this.state) }); }
  done() {                                             // 연출이 끝나면 AI 차례 진행
    const s = actor(this.state); if (s == null || this.seats[s].kind !== 'ai' || this.stop) return;
    clearTimeout(this.tm); this.tm = setTimeout(() => { if (!this.stop && actor(this.state) === s) this.act(s, choose(publicView(this.state), s, this.seats[s].level)); }, 380 + Math.random() * 380);
  }
  close() { this.stop = true; clearTimeout(this.tm); }
}
