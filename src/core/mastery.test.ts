import { describe, expect, it } from 'vitest';
import {
  FAST_POINTS,
  NORMAL_POINTS,
  SLOW_POINTS,
  addMasteryPoints,
  answerPoints,
  isMastered,
  masteryTarget,
  masteryTimeThresholds,
} from './mastery';

describe('D49 掌握目标', () => {
  it('历史错误次数越高目标越大，封顶 24 点', () => {
    expect(masteryTarget(0)).toBe(8);
    expect(masteryTarget(1)).toBe(8);
    expect(masteryTarget(2)).toBe(12);
    expect(masteryTarget(3)).toBe(12);
    expect(masteryTarget(4)).toBe(16);
    expect(masteryTarget(5)).toBe(16);
    expect(masteryTarget(6)).toBe(20);
    expect(masteryTarget(7)).toBe(20);
    expect(masteryTarget(8)).toBe(24);
    expect(masteryTarget(99)).toBe(24);
    expect(masteryTarget(-3)).toBe(8);
    expect(masteryTarget(Number.NaN)).toBe(8);
  });
});

describe('D49 按用时计分', () => {
  it('单选：≤6 秒快速、≤18 秒正常、更久偏慢', () => {
    expect(answerPoints(0, 'choice', false)).toBe(FAST_POINTS);
    expect(answerPoints(6_000, 'choice', false)).toBe(FAST_POINTS);
    expect(answerPoints(6_001, 'choice', false)).toBe(NORMAL_POINTS);
    expect(answerPoints(18_000, 'choice', false)).toBe(NORMAL_POINTS);
    expect(answerPoints(18_001, 'choice', false)).toBe(SLOW_POINTS);
  });

  it('多选与填空使用各自的阈值', () => {
    expect(masteryTimeThresholds('choice', true)).toEqual({ fastMs: 10_000, normalMs: 25_000 });
    expect(masteryTimeThresholds('blank', false)).toEqual({ fastMs: 12_000, normalMs: 30_000 });
    expect(answerPoints(10_000, 'choice', true)).toBe(FAST_POINTS);
    expect(answerPoints(10_001, 'choice', true)).toBe(NORMAL_POINTS);
    expect(answerPoints(25_001, 'choice', true)).toBe(SLOW_POINTS);
    expect(answerPoints(12_000, 'blank', false)).toBe(FAST_POINTS);
    expect(answerPoints(12_001, 'blank', false)).toBe(NORMAL_POINTS);
    expect(answerPoints(30_001, 'blank', false)).toBe(SLOW_POINTS);
  });

  it('脏时长与负值不会产生 NaN：非有限按偏慢，负值按 0 秒', () => {
    expect(answerPoints(Number.NaN, 'choice', false)).toBe(SLOW_POINTS);
    expect(answerPoints(Number.POSITIVE_INFINITY, 'choice', false)).toBe(SLOW_POINTS);
    expect(answerPoints(-500, 'choice', false)).toBe(FAST_POINTS);
  });

  it('掌握点累加与达标判断是纯函数，脏 progress 归零', () => {
    expect(addMasteryPoints(6, 4)).toBe(10);
    expect(addMasteryPoints(Number.NaN, 4)).toBe(4);
    expect(addMasteryPoints(-5, 0)).toBe(0);
    expect(isMastered(7, 0)).toBe(false);
    expect(isMastered(8, 0)).toBe(true);
    expect(isMastered(12, 2)).toBe(true);
    expect(isMastered(12, 4)).toBe(false);
    expect(isMastered(24, 8)).toBe(true);
  });
});
