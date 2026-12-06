export const files = [
 {id:'import',name:'itemImport',type:'local',detail:'detailImport'},
 {id:'stash',name:'itemCfgStash',type:'config',detail:'detailConfig',sourceType:'local',content:'mode: rule\nproxies: []\nproxy-groups: []\nrules: []'},
 {id:'stash-nodes',name:'itemNodesStash',type:'nodes',detail:'detailNodes'},
 {id:'clash-verge',name:'itemCfgClash',type:'config',detail:'detailConfig',sourceType:'local',content:'mode: rule\nproxies: []\nproxy-groups: []\nrules: []'},
 {id:'clash-verge-nodes',name:'itemNodesClash',type:'nodes',detail:'detailNodes'},
];
export const lists = {
 subs:[{id:'jms',name:'itemJms',type:'remote',updatedAt:new Date(Date.now()-12*60*1000).toISOString(),detail:'subMetaA',url:'https://example.invalid/subscription?token=demo-token#noFlow&cacheKey=demo',fetched:{total:999,used:12.4,expire:'2027-01-15'},quota:{plan:'cycle',reset:'monthly',resetDay:11,expiry:'date'}},{id:'bywave',name:'itemBywave',type:'local',detail:'subMetaB',content:'ss://example-node',nodes:[{name:'示例节点 A',uri:'ss://ZGVtbw@node-a.example.invalid:8388#A'},{name:'示例节点 B',uri:'trojan://demo@node-b.example.invalid:443#B'},{name:'示例节点 C（无分享链接）',uri:''}]},{id:'manual-a',name:'itemManualA',type:'remote',detail:'subMetaA',url:'https://example.invalid/manual\nhttps://mirror.example.invalid/manual',updateMode:'manual',updatedAt:'2026-11-28T06:32:00Z'},{id:'manual-b',name:'itemManualB',type:'remote',detail:'subMetaA',url:'https://example.invalid/closed',updateMode:'manual',failDemo:true},{id:'all',name:'itemAll',type:'collection',detail:'subMetaC',subscriptions:['JMS · 示例订阅','ByWave · 示例订阅']}],
 shares:[{id:'share-a',name:'shareConfigA',type:'file',detail:'2026-12-31 12:22 · 剩余 30 天'},{id:'share-b',name:'shareNodesA',type:'sub',detail:'2026-12-31 12:22 · 剩余 30 天'},{id:'share-c',name:'shareConfigB',type:'file',detail:'2026-12-31 12:22 · 剩余 30 天'},{id:'share-d',name:'shareNodesB',type:'col',detail:'2026-12-31 12:22 · 剩余 30 天'}],
};
