import test from 'node:test';
import assert from 'node:assert/strict';
import {publicGateway} from '../public/ps/portfolio-gateway-config.mjs';
import {downstreamPath} from '../public/ps/hero-downstream.mjs';
test('public gateway accepts only fixed bridge route on owner-controlled HTTPS host',()=>{
 const valid='https://agent.hilbert-space.store/portfolio-chat';
 assert.equal(publicGateway(valid),valid);
 const vercel='https://pic-spin-visual-preview.vercel.app/api/portfolio-chat';
 assert.equal(publicGateway(vercel),vercel);
 assert.equal(publicGateway('https://pic-spin-visual-preview.vercel.app/api/other'),'');
 assert.equal(publicGateway('https://pic-spin-visual-preview.vercel.app.evil.test/api/portfolio-chat'),'');
 for(const s of ['',valid+'?key=forbidden','https://anything.test/portfolio-chat','https://user:pass@agent.hilbert-space.store/portfolio-chat','https://qwen.hilbert-space.store/v1','http://agent.hilbert-space.store/portfolio-chat'])
  assert.equal(publicGateway(s),'');
});
test('the navigation bridge runs from card to a later document coordinate',()=>{
 assert.match(downstreamPath([393,405],[90,903]),/^M393\.0 405\.0 C.* 90\.0 903\.0$/);
});
