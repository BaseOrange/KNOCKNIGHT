/* KNOCKNIGHT · 数据层
 * 来源：docs/config/*.json + docs/GDD.md
 * 纯数据，无 DOM 依赖，浏览器挂 window.KNDATA，Node 走 module.exports
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KNDATA = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------------------------------------------------------- 特征表 */
  const FEATURES = [
    {
      id: 'teeth_perfect', name: '牙齿洁白整齐', weight: 40, unlockNight: 1, slot: 'face',
      tell: '他咧嘴喘气。牙白得不正常——没有一丝牙垢，齿列齐得像牙模，灯光一照反出湿冷的高光。',
      short: '牙齿：洁白反光',
      clean: '他张嘴说话，牙缝里塞着东西，右下门牙缺了个小角，边缘发黄。',
      cleanShort: '牙齿：发黄、有缺口'
    },
    {
      id: 'pinpoint_pupils', name: '强光下瞳孔成针尖', weight: 50, unlockNight: 2, slot: 'face',
      tell: '手电光扫过去，他两侧瞳孔猛地缩成两个针尖大的黑点，眼白几乎占满眼眶。那不是被灯晃到，是缩过了头。',
      short: '瞳孔：强光下缩成针尖',
      clean: '手电光扫过去，他的瞳孔正常地缩了一下，边缘仍是圆的。',
      cleanShort: '瞳孔：正常收缩'
    },
    {
      id: 'has_wound', name: '身上有伤', weight: -20, unlockNight: 2, slot: 'body',
      tell: '小臂上一道划伤，血已经结痂发黑；衣服下摆蹭着暗红，是拖过的痕迹。',
      short: '伤口：有血痂',
      clean: '身上没有伤，衣服干净得可疑，连褶子都是新的。',
      cleanShort: '身上：无伤'
    },
    {
      id: 'muddy_shoes', name: '鞋底有泥', weight: -15, unlockNight: 3, slot: 'feet',
      tell: '鞋帮上糊着干泥，裤脚卷到小腿，边缘磨得起毛——是走了一整夜路的人。',
      short: '鞋：泥、裤脚磨破',
      clean: '鞋底干干净净，鞋面没有灰，像是刚从盒子里拿出来。',
      cleanShort: '鞋：干净无灰'
    },
    {
      id: 'nail_clean', name: '指甲过干净', weight: 15, unlockNight: 3, slot: 'hand',
      tell: '指甲修得极短，缝里干干净净。这种天，谁还有空修指甲？',
      short: '指甲：修得极短',
      clean: '指甲缝里全是黑泥，食指关节裂了一道口子。'
    },
    {
      id: 'no_blink', name: '长时间不眨眼', weight: 35, unlockNight: 4, slot: 'face',
      tell: '你盯着他看了十秒。走廊灯闪了两下，他一次都没眨眼。',
      short: '眼睛：十秒未眨眼',
      clean: '他眨眼的频率很快，被灯晃得一直揉眼睛。'
    },
    {
      id: 'speech_conflict', name: '对话前后矛盾', weight: 25, unlockNight: 5, slot: 'talk',
      tell: '', short: '证词：前后矛盾', clean: ''
    },
    {
      id: 'stare_at_you', name: '盯着你，不看床位', weight: 20, unlockNight: 6, slot: 'hall',
      tell: '门开了条缝，他的视线没往屋里扫，直直钉在你脸上，像在数你还剩几颗牙。',
      short: '走廊：视线只在你身上',
      clean: '他先是往屋里瞟了一眼，看有没有空床位，然后才看你。'
    },
    {
      id: 'shadow_wrong', name: '影子方向错误', weight: 40, unlockNight: 7, slot: 'feet',
      tell: '走廊灯在你右手边。他的影子却铺在左边，一动不动，比人慢半拍。',
      short: '影子：方向反了',
      clean: '影子朝门口拉长，随他晃动，是正常的。'
    },
    {
      id: 'cold_skin', name: '体温过低', weight: 35, unlockNight: 9, slot: 'hand',
      tell: '你递水过去，他接的时候指尖擦过你的手背——比铁门还凉，凉得像刚从水里捞出来。',
      short: '体温：冰得反常',
      clean: '手背是热的，掌心全是汗。'
    },
    {
      id: 'name_duplicate', name: '报出屋内名字', weight: 30, unlockNight: 10, slot: 'talk',
      tell: '', short: '证词：报了屋里人的名字', clean: ''
    },
    {
      id: 'mirror_delay', name: '镜中动作延迟', weight: 45, unlockNight: 12, slot: 'hall',
      tell: '', short: '镜面：动作慢半拍', clean: ''
    },
    {
      id: 'uses_weapon', name: '持械且会用', weight: 50, unlockNight: 14, slot: 'body',
      tell: '腰后别着一把羊角锤，柄上缠着胶带，被手掌磨得发亮——是常用的东西。',
      short: '身上：别着羊角锤',
      clean: '两手空空，指甲缝里连铁锈都没有。'
    },
    {
      id: 'copy_face', name: '模仿你认识的人', weight: 60, unlockNight: 18, slot: 'face',
      tell: '这张脸你见过。但笑起来的时候，嘴角比记忆里多抬了半毫米，眼睛没跟着弯。',
      short: '脸：像熟人，差半毫米',
      clean: '一张陌生脸，五官没有哪一处让你想起谁。'
    }
  ];

  /* -------------------------------------------------------------- 观察槽表 */
  const SLOTS = [
    { id: 'face', name: '面部', cost: 0, hint: '牙齿 / 强光瞳孔' },
    { id: 'hand', name: '手部', cost: 0, hint: '指甲 / 体温' },
    { id: 'feet', name: '脚下', cost: 0, hint: '鞋 / 影子' },
    { id: 'body', name: '全身', cost: 1, hint: '伤口 / 携带物' },
    { id: 'hall', name: '走廊', cost: 1, hint: '同伴 / 视线' }
  ];

  /* -------------------------------------------------------------- 对话问题 */
  const QUESTIONS = [
    { id: 'origin', text: '你从哪来？' },
    { id: 'seen', text: '路上见到什么了？' },
    { id: 'alone', text: '你一个人？' },
    { id: 'knows', text: '你认识这栋楼的人吗？' },
    { id: 'injure', text: '你身上有伤？' },
    { id: 'time', text: '外面现在几点？' },
    { id: 'ate', text: '你吃什么了？' },
    { id: 'name', text: '你叫什么？' }
  ];

  /* ---------------------------------------------------------------- 访客档 */
  const TAGS = [
    { id: 'schoolgirl', name: '女学生', title: '大三，文科', voice: '发抖、礼貌', line: '求求你……让我进去，外面有东西。', art: 'npc/schoolgirl.png' },
    { id: 'schoolboy', name: '男学生', title: '大二，体育生', voice: '急、喘', line: '兄弟，开个门，我腿软了。', art: 'npc/schoolboy.png' },
    { id: 'delivery', name: '外卖员', title: '跑单的', voice: '客气、疲惫', line: '还有单没送完……能不能先躲一下。', art: 'npc/delivery.png' },
    { id: 'guard', name: '保安', title: '本楼夜班', voice: '沉、带命令感', line: '我是这栋楼的保安，让我进去。', art: 'npc/guard.png' },
    { id: 'nurse', name: '护士', title: '二院急诊', voice: '冷静、快', line: '有伤员吗？我带了绷带。', art: 'npc/nurse.png' },
    { id: 'cook', name: '食堂阿姨', title: '三楼食堂', voice: '热络、大嗓门', line: '小同学，阿姨给你带了两个馒头。', art: 'npc/cook.png' },
    { id: 'worker', name: '工人', title: '工地架子工', voice: '粗、闷', line: '开门吧，我这儿有撬棍，能帮你顶门。', art: 'npc/worker.png' },
    { id: 'oldman', name: '老人', title: '退休教师', voice: '慢、重复', line: '孩子……我走不动了。', art: 'npc/oldman.png' },
    { id: 'kid', name: '小孩', title: '看着七八岁', voice: '低、几乎没有起伏', line: '哥哥，我妈妈在楼下等我。', art: 'npc/kid.png' },
    { id: 'believer', name: '教徒', title: '自称「听道的」', voice: '平静得过分', line: '门会开的。它在等你开门。', art: 'npc/believer.png' },
    { id: 'couple', name: '情侣', title: '自称和对象走散了', voice: '哭腔', line: '我男朋友还在楼下……求你让我先进去。', art: 'npc/couple.png' },
    { id: 'landlord', name: '房东', title: '隔壁号楼业主', voice: '焦躁、要面子', line: '我租出去的房子，我总得躲一躲吧？', art: 'npc/landlord.png' }
  ];

  const NAMES_M = ['陈默', '李巍', '王磊', '周衡', '赵岩', '孙野', '吴桐', '郑凯'];
  const NAMES_F = ['林小满', '苏晴', '何瑶', '许清清', '叶薇', '唐棠', '沈书', '白露'];
  const NAMES_X = ['阿杰', '小北', '老周', '阿康', '小雨', '小满'];

  /* ------------------------------------------------------------ 原著角色 */
  const CANON = [
    {
      id: 'jiyaoyao', name: '纪瑶瑶', night: 1,
      tag: { id: 'schoolgirl', name: '女学生', title: '大三，文科', voice: '发抖、礼貌', line: '……求求你，让我进去。外面有东西。' },
      role: '校花 · 第一夜的白裙女生',
      bio: '穿着一条白裙，站在门外的时候手抖得厉害。她说是从教学楼一路躲过来的，鞋跟早就断了。',
      quote: '如果是你，你会开门吗？',
      isImpostor: false,
      answers: {
        origin: '教学楼那边……我从三楼一直跑下来的。',
        alone: '我、我本来是和朋友一起的，后来走散了。',
        ate: '两天没吃东西了，牙有点酸……'
      },
      clues: {
        face: {
          text: '她说话时下意识抿了一下嘴。露出的牙齿是象牙白，泛着一点黄，右侧虎牙微微往外凸——普通人该有的样子。',
          short: '牙齿：象牙白略黄，虎牙微凸',
          tone: 'good'
        }
      }
    },
    {
      id: 'fake_suxiaoya', name: '苏小雅', night: 1,
      tag: { id: 'schoolgirl', name: '女学生', title: '纪瑶瑶的闺蜜', voice: '轻、一直在道歉', line: '我是小雅，纪瑶瑶的朋友……她在里面吗？' },
      role: '“纪瑶瑶的闺蜜” · 伪人',
      bio: '她顶着苏小雅的脸站在门外，笑起来嘴角几乎不动。牙齿白得反光，齿列齐得像牙模。',
      quote: '别把我看错。',
      isImpostor: true,
      art: 'suxiaoya',
      features: ['teeth_perfect'],
      answers: {
        origin: '宿舍楼东边，我躲在洗衣房里。',
        alone: '没有，我一个人。瑶瑶先走的。'
      },
      clues: {
        face: {
          text: '她笑起来时嘴唇几乎没有动。牙齿整齐得不正常，白得发亮，像一排刚拆封的瓷片。',
          short: '牙齿：洁白整齐，反光',
          tone: 'warn'
        }
      }
    },
    {
      id: 'suxiaoya', name: '苏小雅', night: 11,
      tag: { id: 'schoolgirl', name: '女学生', title: '纪瑶瑶的闺蜜', voice: '轻、一直在道歉', line: '我是小雅，纪瑶瑶的朋友……她在里面吗？' },
      role: '纪瑶瑶的闺蜜',
      bio: '纪瑶瑶最要好的朋友。她说话总是先道歉，手一直攥着衣角，像是在确认自己还站在这里。',
      quote: '别把我看错。',
      isImpostor: false,
      answers: { origin: '宿舍楼东边，我躲在洗衣房里。', alone: '没有，我一个人。瑶瑶先走的。' }
    },
    {
      id: 'zhongyuqin', name: '钟语琴', night: 2,
      tag: { id: 'doctor', name: '医生', title: '医学博士', voice: '冷静、克制', line: '我是钟语琴。你这儿……还有空位吗？' },
      role: '医学博士 · 冷漠的幸存者',
      bio: '高挑的女人，黑色露肩毛衣配一条深色牛仔裤，手里提着一只磨旧了的急救箱。她看人的眼神很稳，像在判断伤口有多深。',
      quote: '活着的人，总得有人去治。',
      isImpostor: false,
      job: 'doctor',
      survivorType: '医生',
      leavesOnReject: true,
      clues: {
        face: {
          text: '手电光下，她的瞳孔正常地缩了一下；牙齿也是普通人略带黄的颜色。她迎着光看你，没有躲。',
          short: '眼睛与牙齿：正常',
          tone: 'good'
        }
      },
      answers: { origin: 'D 区，实验室那边。', alone: '我习惯一个人走。', knows: '我不认识这栋楼的人。' },
      openText: '你邀她进来。她看了看门外，又看了看你手里的枪，最终侧身进屋，把急救箱放在门边。',
      rejectText: '你没有再留她。她看了你一眼，没有哀求，转身去敲下一扇门。'
    },
    {
      id: 'qinjiangxue', name: '秦江雪', night: 120,
      tag: { id: 'guard', name: '幸存者', title: '精英幸存者', voice: '短、锐、不解释', line: '秦江雪。开门，我替你守住这个门。' },
      role: '精英幸存者',
      bio: '短发扎得很利落，深色外套上全是灰。她站姿像随时准备转身，手腕上有一道新缠的绷带。',
      quote: '我不靠运气活到现在。',
      isImpostor: false,
      answers: { origin: '北面的封锁线外。', alone: '一个人就够了。' }
    },
    {
      id: 'zhongnian_funv', name: '中年女人', night: 2,
      tag: { id: 'neighbor', name: '中年妇女', title: '四十多岁，自称楼下住户', voice: '沙哑、急促', line: '小兄弟，开开门，我就躲一宿。' },
      role: '四十多岁的“邻居” · 伪人',
      bio: '旧外套起了球，头发用皮筋随便扎着。她笑起来露出一口泛黄的牙，门牙还缺了一颗，像是很久没吃过饱饭。',
      quote: '外头全是怪东西……你忍心看我死？',
      she: true,
      isImpostor: true,
      art: 'zhongnian',
      features: ['pinpoint_pupils'],
      clues: {
        face: [
          {
            text: '她张嘴求人时，牙齿泛黄，门牙缺了一颗，齿缝里还有烟渍——和白得像瓷片的伪人完全不一样。',
            short: '牙齿：泛黄、缺了一颗',
            tone: 'neutral'
          },
          {
            featureId: 'pinpoint_pupils',
            text: '手电光扫过她的脸。她的瞳孔骤然缩成两个针尖大的黑点，眼白几乎占满眼眶——缩得太小了。',
            short: '强光：瞳孔缩成针尖',
            tone: 'warn'
          }
        ],
        hall: {
          text: '你刚把门链松开一条缝，她猛地伸手去推门，脸上的恳求一下塌下去，嘴角几乎裂到耳根。',
          short: '行为：突然推门，表情狰狞',
          tone: 'warn'
        }
      },
      answers: {
        origin: '楼下三号楼过来的，家里没人了。',
        seen: '楼道里都是血……我不敢看。',
        alone: '我男人昨晚出去，一直没回来。',
        ate: '家里还剩半袋米，熬了点稀饭。'
      },
      openText: '门刚开一条缝，她就伸手把门顶开。你后退半步，她已经挤进来，反脚把门踹上。',
      rejectText: '你把门链扣回去。她隔着门骂了两句，脚步声却没有走远。',
      shootText: '枪响。她胸口炸开一团乌黑粘稠的血，身体却没有立刻倒下——过了两秒，才直挺挺砸在门槛上。黑血慢慢流进门缝。'
    },
    {
      id: 'hunhun', name: '金链混混', night: 2,
      tag: { id: 'thug', name: '混混', title: '戴着粗金链的危险人物', voice: '嚣张、带脏话', line: '喂，开门！别装死，我知道里面有人。' },
      role: '戴金链子的混混 · 人类',
      bio: '脖子上挂着一条粗金链，黑皮夹克敞着。他嘴上骂骂咧咧，吓得后面排队的人不敢靠近。',
      quote: '再不开门，等老子进去有你好看。',
      she: false,
      isImpostor: false,
      threat: true,
      art: 'hunhun',
      clues: {
        face: {
          text: '他咧嘴骂人，露出一口被烟熏黄的牙，齿列歪斜，没有半点瓷白反光。',
          short: '牙齿：烟渍发黄，齿列不齐',
          tone: 'good'
        },
        body: {
          text: '外套内袋鼓着一把折叠刀，他一只手一直插在兜里，指节攥得发白。',
          short: '身上：藏着折叠刀',
          tone: 'warn'
        }
      },
      answers: {
        origin: '东区，少他妈废话。',
        alone: '老子一个人，赶紧开门。',
        injure: '没伤，你管得着吗？'
      },
      openText: '门开了。混混大摇大摆跨进来，顺手把门反锁，眼睛盯着你桌上的食物。屋里多了一个随时会动手的人。',
      rejectText: '你拒绝了他。他抬脚踹在门上，骂骂咧咧地走了。',
      shootText: '枪响。金链混混倒在地上，血从夹克下面涌出来——鲜红的，是人的血。他脸上还挂着没骂完的狠劲。你开了枪，杀的是一个威胁你的人，不是伪人。'
    }
  ];

  /* 主线脚本：指定夜里按顺序出场的原著访客 */
  const NIGHT_SCRIPTS = {
    1: [
      { canon: 'jiyaoyao' },
      { canon: 'fake_suxiaoya' }
    ],
    2: [
      { canon: 'zhongnian_funv' },
      { canon: 'hunhun' },
      { canon: 'zhongyuqin' }
    ]
  };

  const CANON_NOTES = {
    1: '原著第 1 夜：纪瑶瑶先到，随后“苏小雅”来敲门。牙口检查暴露了后者——她不是人。',
    2: '原著第 2 夜：官方改口——牙齿会骗人，强光下的针尖瞳孔才是新线索。三位访客依次是中年女伪人、金链混混（真人）、钟语琴（真人）。原著里混混流的是红血；钟语琴拒绝留宿后离开，只有纪瑶瑶留在屋内。'
  };

  /* -------------------------------------------------------------- 地点素材 */
  const PLACES = ['一号楼', '二号楼', '三号楼', '四号楼', '五号楼', '南区车棚', '地下车库', '校门口便利店', '七号厂房', '老食堂'];
  const CROSS = ['西边的围墙缺口', '地下车库的通风井', '食堂后门', '天桥底下', '七号厂房的铁皮房'];

  const SCENES = [
    '七楼有个女人趴在栏杆上，一动不动',
    '走廊的声控灯一路亮过来，到我门口灭了',
    '有个人蹲在垃圾桶边上啃东西，我没敢看第二眼',
    '楼梯间的血一直流到三楼，没干',
    '广播还在放，里面没人说话，只有电流声',
    '有人从后面跟着我，我跑起来他也跑，我停下他也停',
    '楼下堆着十几双鞋，人不见了',
    '每个门都敲过，没有一个开'
  ];

  /* -------------------------------------------------------------- 系统播报 */
  const BROADCAST_RIGHT = [
    '今日鉴别要点：{feature}。发现此特征者，请拒绝其进入。',
    '通知：昨夜又有一户被破门。请务必核验{feature}后再开门。',
    '安全提示：伪人无法完美模仿人体。留意{feature}。'
  ];
  const BROADCAST_WRONG = [
    '今日鉴别要点：{feature}。发现此特征者，请拒绝其进入。',
    '通知：经核实，{feature}者一律为人类，可放心接纳。',
    '安全提示：近期谣言称{feature}即为伪人，官方已辟谣。'
  ];
  const NIGHT_BROADCASTS = {
    1: {
      featureId: 'teeth_perfect',
      truthful: true,
      text: '系统播报：伪人拥有一口洁白而整齐的牙齿。发现此特征，请拒绝其进入。',
      warn: '今夜必须庇护至少 1 名人类，否则它们会破门。'
    },
    2: {
      featureId: 'pinpoint_pupils',
      truthful: true,
      text: '18:00 官方播报：今晚将有 3 位客人。\n官方补充：狡猾的伪人会拔牙或染色，牙齿不再可靠。\n新特征：伪人在强光照射下，瞳孔会收缩成针尖状；请与牙齿线索组合验证。',
      warn: '必须确保屋内有房主以外的幸存者过夜，否则它们会破门。',
      holdMs: 5200
    }
  };

  /* ------------------------------------------------------------ 夜晚节奏表 */
  const NIGHTS = [
    { night: 1, visitors: 2, impostorRate: 0.50, accuracy: null, teach: '牙齿', event: null },
    { night: 2, visitors: 3, impostorRate: 0.33, accuracy: null, teach: '牙齿会骗人 · 强光下针尖瞳孔', event: null },
    { night: 3, visitors: 2, impostorRate: 0.40, accuracy: 0.90, teach: '食物压力', event: null },
    { night: 4, visitors: 3, impostorRate: 0.45, accuracy: 0.80, teach: '可能要开枪', event: null },
    { night: 5, visitors: 3, impostorRate: 0.50, accuracy: 0.80, teach: '床位不足', event: null },
    { night: 6, visitors: 4, impostorRate: 0.55, accuracy: 0.70, teach: '屋内混入伪人', event: 'night_kill' },
    { night: 7, visitors: 4, impostorRate: 0.60, accuracy: 0.70, teach: '苍白男', event: 'boss' },
    { night: 8, visitors: 4, impostorRate: 0.60, accuracy: 0.65, teach: '官方突查', event: 'official_raid' },
    { night: 9, visitors: 5, impostorRate: 0.62, accuracy: 0.60, teach: '低温', event: null },
    { night: 10, visitors: 5, impostorRate: 0.65, accuracy: 0.60, teach: '重名', event: 'floor_unlock' }
  ];
  const TIERS = [
    { from: 1, to: 10, rate: [0.00, 0.65], acc: [0.90, 0.60] },
    { from: 11, to: 25, rate: [0.62, 0.72], acc: [0.60, 0.55] },
    { from: 26, to: 45, rate: [0.70, 0.80], acc: [0.55, 0.50] },
    { from: 46, to: 70, rate: [0.78, 0.85], acc: [0.50, 0.50] },
    { from: 71, to: 999, rate: [0.85, 0.90], acc: [0.50, 0.50] }
  ];

  /* ---------------------------------------------------------------- 升级树 */
  const DOORS = [
    { level: 1, name: '木门', durability: 10, cost: 0, unlockNight: 1, desc: '一撞就晃。' },
    { level: 2, name: '加固木门', durability: 25, cost: 10, unlockNight: 1, desc: '钉了三道横撑，能顶住一次。' },
    { level: 3, name: '铁门', durability: 60, cost: 30, unlockNight: 4, desc: '焊死了门轴，撞不开，只能砸。' },
    { level: 4, name: '防盗门', durability: 150, cost: 80, unlockNight: 8, desc: '十二个锁点。开一次要半分钟。' },
    { level: 5, name: '装甲门', durability: 400, cost: 200, unlockNight: 12, desc: '从一辆报废运钞车上拆的。' },
    { level: 6, name: '复合装甲门', durability: 1000, cost: 500, unlockNight: 18, desc: '你不再需要听门外的声音了。' }
  ];
  const BEDS = [
    { level: 1, name: '单人床 ×4', capacity: 4, cost: 0 },
    { level: 2, name: '双层床', capacity: 8, cost: 30 },
    { level: 3, name: '通铺', capacity: 16, cost: 100 },
    { level: 4, name: '分区宿舍', capacity: 32, cost: 300 }
  ];
  const FACILITIES = [
    { id: 'kitchen', name: '厨房', cost: 40, desc: '食物消耗 −25%' },
    { id: 'lighting', name: '照明', cost: 25, desc: '观察必定给出完整信息' },
    { id: 'radio', name: '收音机', cost: 60, desc: '提前一夜听到播报（可能被篡改）' },
    { id: 'clinic', name: '医务室', cost: 80, desc: '夜半伤亡减半' }
  ];

  /* ---------------------------------------------------------------- 经济锚 */
  const ECONOMY = {
    start: { gold: 0, food: 24, capacity: 4, occupants: 1, reputation: 50, doorLevel: 1 },
    rewards: { shelterHuman: 10, killImpostor: 15, nightSurvive: 2 },
    costs: { foodPerPerson: 1, foodPrice: 1, doorRepairPer10: 5 },
    rep: { shelterHuman: 3, killImpostor: 5, rejectHuman: -5, killHuman: -30, timeout: -2, min: 0, max: 100 },
    penalty: { killHumanGold: -50, killHumanVisitorCut: 0.3, starveAccuracy: -0.15 },
    ammo: { shotgunPerNight: 2 }
  };

  /* ------------------------------------------------------------------ 文案 */
  const TEXT = {
    rule1: '白天不能出门。',
    rule2: '每晚必须庇护至少一个活人，否则它们会来敲门。',
    rule3: '屋里出现两个以上伪人，门就守不住了。',
    openHuman: '门开了。他连声道谢，缩到墙角，抱着膝盖发抖。',
    openImpostor: '他跨过门槛，脚步很轻。回头冲你笑了一下——牙齿白得反光。',
    rejectHuman: '你把门链扣回去。他在外面站了很久，才慢慢下楼。',
    rejectImpostor: '门缝里的脸没有任何变化。三秒后，你听见指甲在门上刮了一下。',
    shootHuman: '枪响。他往后倒，眼睛还睁着，嘴唇动了一下：「我……只是想吃口热的。」',
    shootImpostor: '枪响。它没有倒，而是直挺挺地立在原地，然后从中间裂开，流出黑色的血。',
    shootThug: '枪响。金链混混倒在地上，血从夹克下面涌出来——鲜红的，是人的血。他脸上还挂着没骂完的狠劲。你开了枪，杀的是一个威胁你的人，不是伪人。',
    openZhong: '你邀她进来。她看了看门外，又看了看你手里的枪，最终侧身进屋，把急救箱放在门边。',
    rejectZhong: '你没有再留她。她看了你一眼，没有哀求，转身去敲下一扇门。',
    timeout: '你犹豫得太久。门外的人脚步声远去，消失在楼道深处。'
  };

  return {
    FEATURES, SLOTS, QUESTIONS, TAGS, NAMES_M, NAMES_F, NAMES_X,
    CANON, NIGHT_SCRIPTS, CANON_NOTES,
    PLACES, CROSS, SCENES, BROADCAST_RIGHT, BROADCAST_WRONG, NIGHT_BROADCASTS,
    NIGHTS, TIERS, DOORS, BEDS, FACILITIES, ECONOMY, TEXT
  };
});
