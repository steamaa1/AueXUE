-- 音乐播放器接口缓存：ChKSz 免费额度有限，歌单曲目 / 播放直链 / 歌词按需缓存
CREATE TABLE IF NOT EXISTS music_cache (
  cache_key TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_music_cache_expires_at ON music_cache(expires_at);
