/**
 * The five worlds (PRD 9). Rows 0-14; the ground top is row 12 (G). One tile = one world unit.
 *
 * Every level has one checkpoint about halfway, one clock ? block, a star and a fire flower,
 * enough number pickups to reach each puzzle's target, and +1/-1 pads to fix overshooting.
 * For Mario the same markers become keys, springs, locked doors and bridge switches.
 */

import { G, buildLevel, type BuiltLevel, type LevelDef } from './builder';

const greenHills: LevelDef = {
  id: '1-1',
  name: 'Green Hills',
  theme: 'hills',
  backdrop: 'hills',
  sky: 0x6b9eff,
  song: 'greenHills',
  castle: 'classic',
  width: 192,
  build: (b) => {
    b.ground(0, b.cols - 1).start(3);
    b.decor(1, 'bush').decor(20, 'bush').decor(60, 'bush').decor(98, 'bush').decor(140, 'bush');
    b.row(10, G - 4, '?');
    b.row(15, G - 4, 'b1b?b');
    b.enemy(19);
    b.pipe(24, 2);
    b.enemy(28);
    b.pipe(32, 3);
    b.pipe(40, 3);
    b.enemy(44);
    b.pit(48, 50);
    b.row(47, G - 4, 'ooooo');
    b.row(54, G - 4, 'b2b');
    b.enemy(58).enemy(60);
    b.row(64, G - 4, 'bbbbb');
    b.row(66, G - 8, 'D');
    b.row(72, G - 4, '?T?');
    b.pit(78, 80);
    b.enemy(84);
    b.stairs(88, 4, 1);
    b.pit(92, 94);
    b.stairs(95, 4, -1);
    b.checkpoint(100);
    b.row(104, G - 4, 'bFb');
    b.enemy(108, 'spiky');
    b.enemy(112);
    b.pipe(116, 2);
    b.enemy(120);
    b.row(124, G - 4, '?b*b?');
    b.pit(130, 132);
    b.row(129, G - 5, 'ooooo');
    b.enemy(136).enemy(139, 'spiky');
    b.row(143, G - 4, 'b?b?b');
    b.pick(145, G - 7, '+1');
    b.pipe(150, 3);
    b.pit(155, 157);
    b.row(160, G - 4, '1');
    b.enemy(164);
    b.stairs(167, 8, 1);
    b.flag(179);
    b.castle(185);
  },
};

const sunsetHills: LevelDef = {
  id: '1-2',
  name: 'Sunset Hills',
  theme: 'sunset',
  backdrop: 'sunset',
  sky: 0xffad80,
  song: 'sunsetHills',
  castle: 'sunset',
  width: 194,
  build: (b) => {
    b.ground(0, 21).start(3);
    b.decor(14, 'bush');
    b.row(9, G - 4, '?1?');
    b.enemy(16);
    // 4-wide pit
    b.ground(26, 42);
    b.pipe(30, 2);
    b.enemy(35);
    b.row(37, G - 4, 'b2b');
    // 6-wide pit with a sliding lift
    b.lift(43, G - 2, 'x', 3);
    b.ground(49, 66);
    b.enemy(53, 'spiky');
    b.row(57, G - 4, 'bDb');
    b.enemy(62);
    // 8-wide pit with a sliding lift
    b.lift(67, G - 2, 'x', 5);
    b.ground(75, 96);
    b.row(79, G - 4, '?F?');
    b.enemy(84).enemy(86);
    b.checkpoint(92);
    // 5-wide pit with a rising lift up to the high ground
    b.lift(97, G - 1, 'y', 4);
    b.ground(102, 120, G - 4);
    b.row(106, G - 8, '?*?');
    b.enemy(112, 'walker', G - 5);
    b.ground(121, 142);
    b.row(126, G - 4, 'bb?bb');
    b.enemy(132).enemy(136, 'spiky');
    // 7-wide pit with a sliding lift
    b.lift(143, G - 2, 'x', 4);
    b.ground(150, b.cols - 1);
    b.row(154, G - 4, 'bTb');
    b.enemy(158, 'spiky');
    b.enemy(161);
    b.pipe(165, 3);
    b.stairs(170, 6, 1);
    b.flag(181);
    b.castle(187);
  },
};

const numberCastle: LevelDef = {
  id: '1-3',
  name: 'Number Castle',
  theme: 'castle',
  backdrop: 'castle',
  sky: 0x1a1229,
  song: 'numberCastle',
  castle: 'gold',
  width: 186,
  build: (b) => {
    b.ground(0, b.cols - 1).fill(0, 0, b.cols, 3).start(3);
    for (let x = 6; x < b.cols - 10; x += 12) b.decor(x, 'torch', 6);
    b.row(8, G - 4, '?1?');
    b.enemy(13);
    // Gate 3
    b.row(17, G - 1, '+.-');
    b.row(17, 4, 'k');
    b.gate(24, 3);
    b.lava(28, 30);
    b.enemy(34);
    b.row(37, G - 4, 'b2b');
    b.row(42, G - 4, 'D');
    // Gate 6
    b.row(46, G - 1, '+.-');
    b.row(46, 4, 'k');
    b.gate(53, 6);
    b.lava(57, 60);
    b.enemy(64, 'spiky');
    b.row(68, G - 4, '?F?');
    b.enemy(73);
    b.checkpoint(78);
    b.lava(83, 85);
    // Gate 5
    b.row(90, G - 1, '+.-');
    b.row(90, 4, 'k');
    b.gate(97, 5);
    b.enemy(102).enemy(104);
    b.row(108, G - 4, 'b*b');
    b.lava(113, 116);
    b.row(120, G - 4, 'TbDb2');
    b.enemy(126, 'spiky');
    // Gate 10
    b.row(131, G - 1, '+.-');
    b.row(131, 4, 'k');
    b.row(136, G - 4, 'D');
    b.gate(141, 10);
    b.lava(145, 147);
    b.decor(158, 'throne');
    b.decor(152, 'torch', 6).decor(164, 'torch', 6);
    b.flag(170);
    b.castle(177);
  },
};

const skyIslands: LevelDef = {
  id: '1-4',
  name: 'Sky Islands',
  theme: 'sky',
  backdrop: 'sky',
  sky: 0x8ccbff,
  song: 'skyIslands',
  castle: 'sky',
  width: 192,
  build: (b) => {
    b.ground(0, 14).start(3);
    b.row(8, G - 4, '?1?');
    b.ground(18, 34);
    b.row(21, G - 4, 'b2b');
    b.enemy(25);
    b.row(28, G - 1, '+.-');
    // Bridge 7 (gap 35-41)
    b.bridge(34, 7);
    b.ground(42, 60);
    b.enemy(45);
    b.row(48, G - 4, 'bFb');
    b.row(53, G - 1, '+.-');
    b.row(53, G - 8, 'k');
    b.gate(58, 5);
    b.ground(64, 80);
    b.checkpoint(67);
    b.enemy(71, 'spiky');
    b.row(74, G - 4, '?T?');
    // 8-wide gap with a sliding lift
    b.lift(81, G - 2, 'x', 5);
    b.ground(89, 108);
    b.row(91, G - 4, 'bDb');
    b.row(96, G - 4, 'b*b');
    b.enemy(99).enemy(101);
    b.row(103, G - 1, '+.-');
    // Bridge 8 (gap 109-116)
    b.bridge(108, 8);
    b.ground(117, 140);
    b.enemy(120, 'spiky');
    b.row(124, G - 1, '+.-');
    b.row(124, G - 8, 'k');
    b.gate(130, 3);
    b.enemy(134);
    b.ground(144, b.cols - 1);
    b.row(148, G - 4, '?2?');
    b.enemy(152);
    b.stairs(158, 5, 1);
    b.flag(169);
    b.castle(178);
    b.decor(176, 'rainbow', G - 6);
  },
};

const coralReef: LevelDef = {
  id: '1-5',
  name: 'Coral Reef',
  theme: 'reef',
  backdrop: 'reef',
  sky: 0x0d4080,
  song: 'coralReef',
  castle: 'shell',
  water: true,
  width: 184,
  build: (b) => {
    b.ground(0, b.cols - 1).start(3);
    for (let x = 5; x < b.cols - 10; x += 9) b.decor(x, 'weed');
    b.row(8, G - 4, '?1?');
    b.enemy(13);
    b.trench(16, 19);
    b.row(22, G - 1, '+.-');
    b.row(22, 3, 'k');
    // Scale 4 (gate at 34)
    b.scale(29, 4, 34);
    b.enemy(38, 'spiky');
    b.row(41, G - 4, 'b2b');
    b.trench(45, 49);
    b.enemy(52);
    b.row(55, G - 1, '+.-');
    b.row(55, 3, 'k');
    b.row(58, G - 5, 'D');
    // Scale 6 (gate at 67)
    b.scale(62, 6, 67);
    b.checkpoint(73);
    b.row(77, G - 4, '?F?');
    b.trench(82, 86);
    b.enemy(90, 'spiky').enemy(93);
    b.row(97, G - 4, '?D?');
    b.row(101, 3, '*');
    b.row(105, G - 1, '+.-');
    b.row(105, 3, 'k');
    // Scale 9 (gate at 117)
    b.scale(112, 9, 117);
    b.trench(122, 127);
    b.enemy(131);
    b.row(135, G - 4, '?T?');
    b.enemy(140, 'spiky');
    b.enemy(146);
    b.trench(150, 153);
    b.flag(164);
    b.castle(172);
  },
};

export const LEVELS: LevelDef[] = [greenHills, sunsetHills, numberCastle, skyIslands, coralReef];

export function loadLevel(index: number): BuiltLevel {
  return buildLevel(LEVELS[index]);
}
