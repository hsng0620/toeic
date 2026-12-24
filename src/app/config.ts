import { appById } from '../apps';

// 빌드할 때 vite.config.ts가 정해 준다 (--mode voca → 'voca', 그 밖에는 'toeic')
declare const __APP_ID__: string;

/** 지금 빌드한 앱 */
export const APP = appById(typeof __APP_ID__ === 'string' ? __APP_ID__ : undefined);

/** 이 앱의 localStorage 키 ("hoedok:progress:v1") */
export const storageKey = (name: string) => `${APP.storage}:${name}`;
