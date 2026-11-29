// shots.js — the four screenshots of Sakura Hollow.
// Each shot is a staged pose: where the player stands, which way they face,
// where the camera sits, and which HUD words are showing. The render script
// opens ?shot=<name>, the game runs a few frames so petals, butterflies and
// crystals settle, then main.js freezes the frame and raises __shotReady.
//
//   1-title — wide archipelago, title card over the floating village.
//   2-play  — third-person in the flower field, the player placing a
//             sakurawood block, the pond lantern and a sky-crystal
//             behind them. (The pagoda is not visible from any
//             player-big angle — canopy ring — so the shot frames
//             the field, pond and crystal instead.)
//   3-flip  — the player upside-down on the underside of the island, BIG in
//             frame, a sky-crystal floating close beside them.
//   4-hunt  — the player reaching for a sky-crystal in front of the
//             great pagoda's red roofs.

import * as THREE from '../vendor/three.module.min.js';
import { TITLE } from './config.js';

export const SHOTS = ['title', 'play', 'flip', 'hunt'];

function lookAtCamera(camera, x, y, z, tx, ty, tz, upY = 1) {
  camera.position.set(x, y, z);
  camera.up.set(0, upY, 0);
  camera.lookAt(tx, ty, tz);
}

export function applyShot(game, name) {
  const { player, hud } = game;
  game.state.started = true;
  game.state.thirdPerson = false;

  if (name === 'title') {
    game.setMode('title');
    hud.showTitleCard(
      TITLE,
      'a floating sakura village · flip the sky · gather 9 sky-crystals',
      'click to play',
    );
    player.placeAt(0.5, 35, 12);
    player.yaw = Math.PI;
    player.pitch = 0;
    return {
      camera: (camera) => lookAtCamera(camera, 66, 60, 100, 0, 33, -2),
    };
  }

  if (name === 'play') {
    game.setMode('play');
    hud.hideTitle();
    hud.setPrompt('');
    game.state.thirdPerson = true;
    // Stand in the yellow rapeseed flower field on the west terrace,
    // facing WEST toward the pond and the west rim. The pagoda cannot
    // be seen from any player-big angle (sightline-scanned: the torii
    // and the sakura canopy ring block the field, south path, plaza
    // and north court alike), so the shot frames the field, the pond
    // lantern, the west plinth crystal and the rim instead — with the
    // player BIG and the placed block clear beside them.
    player.placeAt(-24, 28, 14);
    player.yaw = -Math.PI / 2;
    // Look down, place one sakurawood block on the grass, then look back
    // up so the flower rows, pond lantern and crystal fill the frame.
    player.pitch = -0.5;
    game.state.hotbarIndex = 3; // sakurawood
    hud.setHotbar(3);
    game.placeBlock();
    player.pitch = -0.12;
    // Custom camera from the south-east, HIGH above the player, aimed
    // west-down across the field: the player is big and fully visible
    // (the low camera let the flower rows swallow their legs), the
    // placed block clear to their left, the west plinth crystal
    // above it, flower rows, pond lantern and pond behind.
    // (Scanner-verified: head 4.2deg / feet 11.3deg off-axis, block
    // + crystal + pond sightlines clear, canopy behind the camera.)
    return {
      camera: (camera) => {
        hud.toast('🌸 Welcome to Sakura Hollow — F flips gravity!');
        hud.setPrompt(''); // the west plinth crystal is near; this is the play shot, not the hunt
        lookAtCamera(camera, -20, 33.5, 20, -25, 29.5, 13.5);
      },
    };
  }

  if (name === 'flip') {
    game.setMode('flip');
    hud.hideTitle();
    game.state.thirdPerson = true;
    // Feet on the ceiling of the carved under-shelf: the cliff cap sits at
    // y = 18, so a flipped player stands at pos.y = 18.
    player.placeAt(4, 18, 24);
    player.gravityDir = -1;
    player.yaw = -0.7;
    player.pitch = 0.05;
    hud.setFlipped(true);
    hud.setPrompt('🌀 Upside-down! F flips gravity back.');
    hud.banner('🌀 GRAVITY FLIPPED');
    // Camera NORTH of the player, looking south: the upside-down villager
    // is close and big, the hanging crystal floats beyond them (smaller
    // than the player), and the lantern-hung underside fills the frame.
    // The banner is re-raised here so it is still up when the render
    // script screenshots (it would otherwise expire during settling).
    return {
      camera: (camera) => {
        hud.banner('🌀 GRAVITY FLIPPED');
        // Warm light under the pink ceiling: the underside faces get
        // almost no sun, so the grotto is lit from within. Shot-only
        // (a fresh page per shot — the other shots never see it).
        // Sits low and south so it also washes the far wall.
        const scene = game.view && game.view.scene;
        if (scene && !scene.getObjectByName('flipGrottoLight')) {
          const grottoLight = new THREE.PointLight(0xffd9a0, 55, 50, 2);
          grottoLight.position.set(4, 12.5, 27);
          grottoLight.name = 'flipGrottoLight';
          scene.add(grottoLight);
        }
        // Aim east of the player so they sit left of the centred
        // "sky-crystal is near" prompt pill instead of behind it.
        lookAtCamera(camera, 2.5, 15, 20.5, 6, 17, 25, -1);
      },
    };
  }

  if (name === 'hunt') {
    game.setMode('hunt');
    hud.hideTitle();
    game.state.thirdPerson = true;
    // Stage one crystal outdoors, floating over the plaza in front of the
    // great pagoda's south face, so player, crystal and red roofs are all
    // in one frame.
    const staged = game.crystals[4];
    if (staged) {
      staged.pos.set(10, 37, 2);
      staged.baseY = 37;
      staged.mesh.position.set(10, 37, 2);
      staged.mesh.visible = true;
      staged.taken = false;
    }
    player.placeAt(12, 35, 6);
    player.yaw = -2.68;
    player.pitch = -0.06;
    hud.setPrompt('🌸 A sky-crystal is near — reach for it!');
    // Custom camera from the south-east, above the plaza grass: player in
    // the foreground, staged crystal mid-frame, pagoda behind. (The east
    // shrine sightline is blocked by a sakura canopy.)
    return {
      camera: (camera) => lookAtCamera(camera, 14, 40, 12, 10, 35.5, 0),
    };
  }

  return { camera: null };
}
