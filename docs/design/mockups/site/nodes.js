const sources = {
 jms: [['JMS 美国·Los Angeles S1 入口 [US]','SS',82],['JMS 美国·Los Angeles S2 入口 [US]','VLESS',96],['JMS 美国·Fremont S801 入口 [US]','VLESS',164],['JMS 日本·Tokyo S3 入口 [JP]','VLESS',58],['JMS 香港·HKT S5 入口 [HK]','SS',41],['JMS 新加坡·SG S2 入口 [SG]','VLESS',730]],
 bywave: [['ByWave CN｜香港01 [HK]','ANYTLS',80],['ByWave CN｜香港03 [HK]','ANYTLS',75],['ByWave US｜洛杉矶｜家宽 [US]','ANYTLS',null]],
 manualA: [['示例节点 A','SS',120],['示例节点 B','TROJAN',260],['示例节点 C（无分享链接）','SS',null],['示例节点 D','VLESS',48]],
 stash: [['TAG 澳门家宽 01｜5x MO [MO]','SS',55],['TAG 孟加拉｜2x BD [BD]','SS',23],['TAG 台湾 01｜1x TW [TW]','SS',52],['TAG 泰国家宽｜10x TH [TH]','SS',79],['TAG 香港家宽 01｜1x HK [HK]','SS',50],['TAG 香港家宽 03｜1x HK [HK]','SS',56]],
 iproyal: [['IPRoyal US','SOCKS5',310],['IPRoyal SG','SOCKS5',null],['IPRoyal TW','SOCKS5',205]],
};
const byId = {
 jms: sources.jms, bywave: sources.bywave, 'manual-a': sources.manualA, 'manual-b': [],
 all: [...sources.jms, ...sources.bywave, ...sources.stash],
 import: sources.iproyal, 'stash-nodes': sources.stash, 'clash-verge-nodes': sources.stash.slice(0, 4),
};
export const level = ms => ms == null ? 'none' : ms >= 500 ? 'bad' : ms >= 200 ? 'warn' : 'ok';
const levelAt = (ms, i) => ms == null ? (i % 3 === 0 ? 'bad' : 'none') : level(ms + (i % 4 === 3 ? 380 : 0));
export function demoNodes(id) {
 return (byId[id] || sources.manualA).map(([name, type, ms], index) => ({
  name, type, ms, dead: ms === null && type === 'ANYTLS' && index === 2, testing: false,
  ago: ms == null ? null : 5 + (index * 7) % 40,
  history: Array.from({ length: 7 }, (_, i) => ms == null ? 'none' : levelAt(ms, i + index)),
 }));
}
