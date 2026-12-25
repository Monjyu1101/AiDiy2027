// 認証した制御接続の開始時だけ送る。UTC より東を正の分数で表す。
function roboLocalTime(date = new Date()) {
  return {unixMs: date.getTime(), offsetMinutes: -date.getTimezoneOffset()};
}

if (typeof module !== "undefined") module.exports = {roboLocalTime};
