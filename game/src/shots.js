// shots.js — the four screenshots of Sakura Hollow.
// Each shot is a staged pose: where the player stands, which way they face,
// where the camera sits, and which HUD words are showing. The render script
// opens ?shot=<name>, the game runs a few frames so petals, butterflies and
// crystals settle, then main.js freezes the frame and raises __shotReady.
//
//   1-title — wide archipelago, title card over the floating village.
//   2-play  — third-person on the plaza, the player placing a sakurawood
//             block, the great pagoda and its lanterns alive behind them.
//   3-flip  — the player upside-down on the underside of the island, BIG in
//             frame, a sky-crystal floating close beside them.
//   4-hunt  — the player reaching for a sky-crystal in front of the
//             great pagoda's red roofs.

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
    // facing east across the village toward the great pagoda. The field
    // is a reserved zone with no sakura trees, so the sightline is clear
    // (verified against the generated world: every plaza sightline is
    // blocked by the giant sakura canopies overhanging the south edge).
    player.placeAt(-24, 28, 14);
    player.yaw = Math.PI / 2;
    // Look down, place one sakurawood block on the grass, then look back
    // up so the flower field, pond, plaza and pagoda fill the frame.
    player.pitch = -0.5;
    game.state.hotbarIndex = 3; // sakurawood
    hud.setHotbar(3);
    game.placeBlock();
    player.pitch = -0.12;
    // Custom camera from the west, above the pond, aimed up the field so
    // the player, the flower rows and the village roofs share the frame.
    // (Verified clear against the generated world.)
    return {
      camera: (camera) => {
        hud.toast('🌸 Welcome to Sakura Hollow — F flips gravity!');
        hud.setPrompt(''); // the west plinth crystal is near; this is the play shot, not the hunt
        lookAtCamera(camera, -31, 34, 19, -20, 30, 8);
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
        lookAtCamera(camera, 2, 15.5, 20, 5, 17, 25, -1);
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
