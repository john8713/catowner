import assert from 'node:assert/strict';
import { CARD } from '../public/js/game/data.js';
import { Vector3, Quaternion, PerspectiveCamera } from '../public/vendor/three.js';
const p = { style: {}, classList: { add(){}, remove(){}, toggle(){} } };
globalThis.document = { addEventListener(){}, querySelector: () => p };
const { Interaction } = await import('../public/js/app/interaction.js');
const { Game } = await import('../public/js/app/game.js');
const game = Object.assign(Object.create(Game.prototype), {stage:{camera:new PerspectiveCamera()}, atlasUrl:'cards-v8.webp', ready:false, mode:'game', session:{mine:[]}, top:{z:null}});
for (let id=1;id<=108;id++) {
  const c = { id, quat:new Quaternion(), pos:new Vector3(0,0,-3) };
  const front = id<60 ? 2+CARD[id].type : id<80 ? 11+id-60 : id<90 ? 31 : 33;
  for(const flip of [false,true]) {
    c.quat.setFromAxisAngle(new Vector3(0,0,1),flip ? Math.PI : 0);
    if(flip && id<80) { assert.equal(game.visibleCell(c),null); continue; }
    const cell=front+Number(flip);
    game.select(null);
    p.style.backgroundPosition = '';
    const input = Object.assign(Object.create(Interaction.prototype), {
      game, pts:new Map(), el:{setPointerCapture(){}}, hit:()=>({card:c})
    });
    game.touchStart = () => {};
    const event = { pointerId:1, pointerType:'touch', clientX:120, clientY:350, button:0 };
    input.down(event);
    input.up({...event,type:'pointerup'});
    assert.equal(game.sel,c);
    assert.equal(p.style.backgroundSize,'800% 500%');
    const [x,y]=p.style.backgroundPosition.split(' ').map(parseFloat);
    assert.equal(Math.round(x*7/100),cell%8);
    assert.equal(y,Math.floor(cell/8)*25);
  }
}
assert.equal(game.visibleCell({id:0}),null);
console.log('카드 108장 확대 및 뒷면 확인 통과');
