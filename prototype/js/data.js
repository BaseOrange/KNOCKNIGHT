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
      id: 'burn_black', name: '烧伤或大面积黑块', weight: 55, unlockNight: 3, slot: 'body',
      tell: '衣料掀开的地方，皮肤皱缩成一片焦黑，边缘泛着暗红，像被高温烤过之后又结了痂。',
      short: '皮肤：烧伤黑块',
      clean: '露出的皮肤都在，颜色正常，没有烧伤，也没有大面积黑块。',
      cleanShort: '皮肤：无烧伤黑块'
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
      id: 'fever_sick', name: '发热咳嗽', weight: -30, unlockNight: 8, slot: 'face',
      tell: '他脸颊烧得发红，说话前先捂着嘴咳了两声，额角全是虚汗。这种时候，生病的人反倒像个人。',
      short: '面色：发热、咳嗽',
      clean: '他脸色白得发青，额头冰凉，一声都没咳。',
      cleanShort: '面色：没有病态'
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
    { id: 'face', name: '面部', cost: 0, hint: '牙齿 / 强光瞳孔 / 病容' },
    { id: 'hand', name: '手部', cost: 0, hint: '指甲 / 体温' },
    { id: 'feet', name: '脚下', cost: 0, hint: '鞋 / 影子' },
    { id: 'body', name: '全身', cost: 1, hint: '伤口 / 烧伤黑块 / 携带物' },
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
    ],
    3: [
      {
        script: {
          id: 'n3_smiler', name: '咧嘴的男人',
          tag: {
            id: 'smiler', name: '咧嘴的男人', title: '一直在笑', voice: '热情、过头',
            line: '你好啊！外面太可怕了，让我进去吧。', art: 'npc/schoolboy.png'
          },
          she: false, isImpostor: true,
          features: ['teeth_perfect', 'pinpoint_pupils'],
          role: '第一波 · 伪人',
          bio: '他站在门外，一直咧着嘴笑。牙齿白得整齐，手却在往门锁上摸。',
          quote: '你开开门，我进去慢慢跟你说。',
          clues: {
            face: [
              {
                featureId: 'teeth_perfect',
                text: '他咧嘴一笑，牙齿排列得异常整齐，灯光一照白得反光。',
                short: '牙齿：异常整齐反光', tone: 'warn'
              },
              {
                featureId: 'pinpoint_pupils',
                text: '手电扫过去，他双眼血红，瞳孔骤然缩成两个针尖。',
                short: '强光：瞳孔缩成针尖', tone: 'warn'
              }
            ],
            hall: {
              text: '你低头找门链的工夫，他的手指已经搭上了门锁，脸上的笑一点没变。',
              short: '动作：伸手摸门锁', tone: 'warn'
            }
          },
          answers: {
            origin: '楼下过来的，外面全是那种东西！',
            seen: '它们跑得可快了，我差点没躲开。',
            alone: '就我一个，我胆子小。',
            ate: '没吃，饿得前胸贴后背。',
            name: '你就叫我老李吧。'
          },
          openText: '门刚开一条缝，他就挤了进来，脸上的笑没有变，眼睛却始终盯着你手里的枪。',
          rejectText: '你把门链扣回去。他还在笑，手指在你门锁上停了一下才缩回去。',
          shootText: '枪响。它眉心炸开一个洞，却没有立刻倒下，只是歪着头，还在笑。几秒后，黑白色的液体从创口里淌下来。'
        }
      },
      {
        script: {
          id: 'n3_burned_worker', name: '焦黑的工人',
          tag: {
            id: 'burned_worker', name: '焦黑的工人', title: '工地架子工', voice: '哑、急',
            line: '让我进去……我身上不碍事，真不碍事。', art: 'npc/worker.png'
          },
          she: false, isImpostor: true,
          features: ['burn_black'],
          role: '第二波 · 伪人',
          bio: '他抬手挡了挡脸，袖口滑下去，露出一片焦黑的皮肤。',
          quote: '别看……烧的，都是烧的。',
          clues: {
            body: {
              featureId: 'burn_black',
              text: '袖口滑下去，小臂到锁骨糊成一片焦黑，皮肤像烧裂的树皮，边缘还渗着暗红的组织液。',
              short: '皮肤：大片烧伤黑块', tone: 'warn'
            }
          },
          answers: {
            origin: '七号厂房逃出来的，那边全烧了。',
            seen: '火，全是火，还有人往火里走。',
            alone: '一个人，就我一个。',
            injure: '没伤，就是脏了点。'
          },
          openText: '他低着头侧身进来，身上的焦味一下子塞满了整间屋子。',
          rejectText: '你关上门。他贴上门板，哑着嗓子又求了两句，才慢慢走开。',
          shootText: '枪响。它胸前绽开一个焦黑的洞，没有红血，只有粘稠的黑白液体沿着衣角往下滴。'
        }
      },
      {
        script: {
          id: 'n3_burned_woman', name: '烧伤的女人',
          tag: {
            id: 'burned_woman', name: '烧伤的女人', title: '披着旧外套', voice: '轻、发抖',
            line: '求求你……我后面还有东西在追。', art: 'npc/nurse.png'
          },
          she: true, isImpostor: true,
          features: ['burn_black', 'pinpoint_pupils'],
          role: '第三波 · 伪人',
          bio: '外套领口下缠着发黑的纱布，她说那是烧伤。',
          quote: '我不占地方，让我躲一下就好。',
          clues: {
            face: {
              featureId: 'pinpoint_pupils',
              text: '光扫过她的脸，瞳孔缩成针尖，牙齿却泛黄不齐，像是普通人的牙。',
              short: '强光：瞳孔缩成针尖', tone: 'warn'
            },
            body: {
              featureId: 'burn_black',
              text: '纱布下面没有药味。大片焦黑的皮肤一直爬到肩头，边缘裂开却没有渗血。',
              short: '皮肤：大片烧伤黑块', tone: 'warn'
            }
          },
          answers: {
            origin: '食堂后门，那边塌了。',
            seen: '有人蹲在路边啃东西，我不敢看第二眼。',
            alone: '我一个人。',
            injure: '腿上有点烧伤，不严重。'
          },
          openText: '她低着头走进来，旧外套拖过门槛，留下一点灰色的灰。',
          rejectText: '你关上门。她在门外咳了两声，那声音干得像纸。',
          shootText: '枪响。她向后仰倒，创口里没有鲜血，黑白色液体慢慢浸透了旧外套。'
        }
      },
      {
        script: {
          id: 'n3_sneak', name: '压低帽檐的人',
          tag: {
            id: 'sneak', name: '压低帽檐的人', title: '外卖员打扮', voice: '低、急促',
            line: '别出声，开门，让我进去。', art: 'npc/delivery.png'
          },
          she: false, isImpostor: true,
          features: ['burn_black'],
          role: '第四波 · 伪人',
          bio: '帽檐压得很低，像是不想让人看清脸。手背上的皮肤却藏着黑块。',
          quote: '快一点，别让它们看见。',
          clues: {
            body: {
              featureId: 'burn_black',
              text: '他伸手推门时，袖口露出的手背全是炭黑色的裂纹，一直蔓延到小臂。',
              short: '手背：炭黑色烧伤', tone: 'warn'
            },
            hall: {
              text: '他贴着门框站着，帽檐下的视线却越过你，往屋里扫了一圈。',
              short: '走廊：往屋里扫视', tone: 'warn'
            }
          },
          answers: {
            origin: '地下车库。',
            seen: '没什么，都死了。',
            alone: '嗯。',
            ate: '没吃。'
          },
          openText: '他进门时没有脱帽，反手把门带上，帽檐下露出一点焦黑的皮肤。',
          rejectText: '你关上门。门外安静了几秒，随后传来指甲刮过门板的声音。',
          shootText: '枪响。帽檐下的人形晃了一下，黑白液体从衣领里涌出来，淌到门槛上。'
        }
      },
      {
        script: {
          id: 'n3_couple', name: '田构与于静香',
          tag: {
            id: 'young_couple', name: '年轻情侣', title: '两个人，互相扶着', voice: '紧张、疲惫',
            line: '我们两个一起……能让我们进去吗？', art: 'npc/couple.png'
          },
          she: false, isImpostor: false,
          features: [],
          role: '第五波 · 一对真人',
          bio: '官方说今晚有五名访客，门外却站着第六个人。田构和于静香都二十出头，一路互相扶着逃过来。',
          quote: '别丢下她，要检查就检查我们两个。',
          pair: {
            members: [
              { name: '田构', tag: '年轻情侣', role: '年轻情侣 · 真人', bio: '二十出头，牙被烟熏得发黄，眼睛哭得红肿。', quote: '别丢下她。' },
              { name: '于静香', tag: '年轻情侣', role: '年轻情侣 · 真人', bio: '二十出头，后背有一块从小到大的黑斑。', quote: '我后背那个是胎记。' }
            ]
          },
          clues: {
            face: [
              {
                text: '田构的牙被烟熏得发黄，于静香的牙略白但排列不齐。两个人都通过了牙口检查。',
                short: '牙齿：田构发黄，于静香不齐', tone: 'neutral'
              },
              {
                text: '强光下，两个人的瞳孔都正常收缩，边缘仍是圆的。',
                short: '强光：两人瞳孔正常', tone: 'good'
              }
            ],
            body: {
              text: '于静香后背有一块巴掌大的黑斑，边缘很整齐。她说是从小到大的胎记，六岁做过激光。',
              short: '黑斑：于静香说是胎记', tone: 'neutral'
            }
          },
          answers: {
            origin: '从二号楼过来的，我们俩一直躲在一块。',
            seen: '街上全是兵，我们绕后巷过来的。',
            alone: '不是一个人……我们两个。',
            ate: '分了一包饼干，最后半块给她了。',
            injure: '没伤，就是吓坏了。',
            time: '不知道，大概三点了。',
            knows: '不认识。',
            name: '我叫田构，她叫于静香。'
          },
          openText: '门开了。田构先把于静香让进来，自己才侧身进门，反手把门带上。两个人都靠着墙，手一直没松开。',
          rejectText: '你关上门。门外安静了一会儿，两个人的脚步声慢慢远了。',
          shootText: '枪响。田构挡在于静香身前倒下去，血是鲜红的。于静香尖叫着跪下来，把他抱在怀里。'
        }
      }
    ]
  };

  const CANON_NOTES = {
    1: '原著第 1 夜：纪瑶瑶先到，随后“苏小雅”来敲门。牙口检查暴露了后者——她不是人。',
    2: '原著第 2 夜：官方改口——牙齿会骗人，强光下的针尖瞳孔才是新线索。三位访客依次是中年女伪人、金链混混（真人）、钟语琴（真人）。原著里混混流的是红血；钟语琴拒绝留宿后离开，只有纪瑶瑶留在屋内。',
    3: '原著第 17–20 章：官方宣布从今夜起处决一名伪人奖励 10 金币，并将在次日房主群公布区域击杀榜；除伪应急部队进入各区域。新线索是“烧伤或大面积黑块”。五波访客中前四位都是伪人：第一个咧嘴笑的男人牙齿异常整齐、瞳孔呈针尖，随后三名伪人身上都带着烧伤黑块。第五波是一对情侣田构、于静香：官方说五人，门外却有六个人。两人牙齿和瞳孔都像正常人，于静香背后的黑斑是胎记。'
  };

  /* 区域击杀榜：第 3 夜起在结算时生成，玩家会进入同一张榜单 */
  const KILL_BOARD = {
    area: 'C区',
    rivals: [
      { name: '马俊明', room: '603', kills: 5 },
      { name: '李凡', room: '716', kills: 4 },
      { name: '丁岩', room: '317', kills: 2 },
      { name: '赵铁柱', room: '207', kills: 1 },
      { name: '邓俊', room: '514', kills: 1 }
    ]
  };

  /* -------------------------------------------------------------- M7 房主群
   * 第一切片：晨间群聊时间线、禁言状态、钓鱼/求救/炫耀/情报消息与可回应操作。
   * 原著第 11 章广播：处决伪人奖励 10 金币、区域击杀榜次日公布，并宣布随后解除房主群禁言。
   * 发言解锁夜、消息文案与行动收益为原型平衡改编，不冒充原著数值。 */
  const OWNER_GROUP = {
    name: 'C区房主群',
    openNight: 3,
    maxHistory: 48,
    feedPerNight: 4,
    intelCap: 2,
    filters: [
      { id: 'all', name: '全部' },
      { id: 'help', name: '求救' },
      { id: 'show', name: '炫耀' },
      { id: 'bait', name: '钓鱼' },
      { id: 'intel', name: '情报' },
      { id: 'official', name: '官方' }
    ],
    pool: [
      {
        key: 'bandage', cat: 'help', from: '丁岩', room: '317', minNight: 1,
        text: '3 楼楼梯口有人被咬穿了小腿，谁家还有绷带？我拿一包压缩饼干换。',
        actions: [
          { id: 'lend', label: '分他一份食物', cost: { food: 1 }, gain: { reputation: 3 }, reply: '你把一包吃的和绷带从门缝递了出去。丁岩在群里回了个作揖。' },
          { id: 'advice', label: '教他先隔门看伤', gain: { intel: 1 }, reply: '你提醒他别放人进屋，先隔着门看清伤口。十分钟后他回：门外那个已经走了。' }
        ]
      },
      {
        key: 'door502', cat: 'help', from: '赵铁柱', room: '207', minNight: 1,
        text: '有人一直敲我门，说是 502 的住户。可 502 昨晚就没亮过灯，我该不该开？',
        actions: [
          { id: 'warn', label: '劝他别开，先看牙和瞳孔', gain: { reputation: 2, intel: 1 }, reply: '赵铁柱回了个“好”。群里其他人也把你这句话顶了上去。' },
          { id: 'egg', label: '起哄让他开门', gain: { reputation: -2 }, reply: '你回了句“开吧”。五分钟后，赵铁柱的头像灰了。群里安静下来。' }
        ]
      },
      {
        key: 'showkill', cat: 'show', from: '马俊明', room: '603', minNight: 1,
        text: '昨晚门口那个一直笑的，被我一枪崩了。你们说的烧痕是真的，它半边身子都是黑的。',
        actions: [
          { id: 'praise', label: '夸一句：干得漂亮', gain: { reputation: 1 }, reply: '你回了个大拇指。马俊明把击杀记录又发了一遍。' },
          { id: 'details', label: '追问它的破绽', gain: { intel: 1 }, reply: '他说：别听它说从哪来，先看它在强光下的瞳孔。' }
        ]
      },
      {
        key: 'sanitizer', cat: 'bait', from: '匿名房主', room: '???', minNight: 1,
        text: '内部渠道消毒片，一盒 12 金币，先钱后货。手慢无，最后三盒。',
        actions: [
          {
            id: 'buy', label: '转 12 金币买一盒', cost: { gold: 12 },
            outcomes: [
              { gain: { food: 2 }, reply: '对方真的把两包真空干粮挂在了你门把手上。群里有人骂他是奸商，但东西是真货。' },
              { gain: {}, reply: '你把 12 金币转了过去。下一秒，对方的头像灰了——他退了群。' }
            ]
          },
          { id: 'report', label: '提醒大家这是钓鱼', gain: { reputation: 2, intel: 1 }, reply: '管理员撤掉了这条消息。几个人在群里给你点了赞。' }
        ]
      },
      {
        key: 'truck', cat: 'intel', from: '赵铁柱', room: '207', minNight: 1,
        text: '刚看见除伪应急部队的灰色面包车停在西门外。他们今天在查门牌，没事别往那边晃。',
        actions: [
          { id: 'note', label: '记下来（下夜观察 +1）', gain: { intel: 1 }, reply: '你把西门标成了禁区。这条消息被你置顶。' },
          { id: 'ignore', label: '划过去', reply: '你没把这事放在心上。' }
        ]
      },
      {
        key: 'foodshare', cat: 'show', from: '邓俊', room: '514', minNight: 2,
        text: '今天从柜子底下翻出半箱午餐肉。谁家有富余的净水片，可以来换两罐。',
        actions: [
          { id: 'trade', label: '花 8 金币换两罐', cost: { gold: 8 }, gain: { food: 2 }, reply: '邓俊把两罐午餐肉从门缝里推了过来。' },
          { id: 'ignore', label: '划过去', reply: '你没有接话。这条消息很快被刷了上去。' }
        ]
      },
      {
        key: 'muted', cat: 'intel', from: '李凡', room: '716', minNight: 2, maxNight: 2,
        text: '群里晚上还是没法说话，管理员只留了早上的记录。你们那边能发言吗？',
        actions: [
          { id: 'reply', label: '试着回一句', gain: { reputation: 1 }, reply: '你打了几个字，输入框上方跳出提示：当前处于禁言期。' }
        ]
      },
      {
        key: 'supermarket', cat: 'intel', from: '李凡', room: '716', minNight: 2,
        text: '地下超市入口昨晚有手电光，好像有人。但昨天放消息给我的那个东西，也提到过超市。',
        actions: [
          { id: 'record', label: '记下地下超市位置', gain: { intel: 1 }, reply: '你把地下超市入口的位置记在了手背上。' },
          { id: 'caution', label: '提醒他别轻信', gain: { reputation: 1, intel: 1 }, reply: '你回他：先确认消息是谁放出来的。他回：有道理。' }
        ]
      },
      {
        key: 'axe', cat: 'bait', from: '丁岩', room: '317', minNight: 3,
        text: '我这有把多余的消防斧，50 金币出。昨天砍过一个黑血的，刃口有点卷，不议价。',
        actions: [
          {
            id: 'deal', label: '讨价还价到 20 金币', cost: { gold: 20 },
            outcomes: [
              { gain: { food: 1 }, reply: '丁岩骂骂咧咧地卖了。搬斧头时，你发现柄上还卡着半块压缩饼干。' },
              { gain: {}, reply: '你转了 20 金币。丁岩收钱后发了个“哈哈”，就再也没回。' }
            ]
          },
          { id: 'pass', label: '算了，不碰二手货', reply: '你没有回复，把这条消息划了过去。' }
        ]
      },
      {
        key: 'rank', cat: 'show', from: '马俊明', room: '603', minNight: 3,
        text: '刚看榜单，我这礼拜杀伪人的数进了区域前五。你们要是怕看走眼，就把强光打开。',
        actions: [
          { id: 'praise', label: '跟一句恭喜', gain: { reputation: 1 }, reply: '你回了个“厉害”。马俊明很高兴，在群里发了张模糊的截图。' },
          { id: 'ask', label: '问他排名在哪看', gain: { intel: 1 }, reply: '他说：官方一公布，群里就会有人贴出来。' }
        ]
      },
      {
        key: 'shelter', cat: 'help', from: '李凡', room: '716', minNight: 4,
        text: '附近有个安全屋对外收人，说要交投名状。我不敢一个人去，有人一起吗？',
        actions: [
          { id: 'advice', label: '劝他先观察据点', gain: { reputation: 1, intel: 1 }, reply: '你让他别把物资和门牌号一起发出去。李凡说会先去踩点。' },
          { id: 'join', label: '答应一起去看', gain: { reputation: 2 }, reply: '你答应了。李凡发来一个坐标，并补了一句：记得带枪。' }
        ]
      },
      {
        key: 'canned', cat: 'show', from: '邓俊', room: '514', minNight: 4,
        text: '床底下翻到一箱罐头，数了数十二个。今天谁也别来换，我自己留着。',
        actions: [
          { id: 'joke', label: '回个“分我一个”', gain: { reputation: 1, food: 1 }, reply: '邓俊回了你个翻白眼的表情，然后真往你门把手上挂了一罐。' },
          { id: 'ignore', label: '不凑热闹', reply: '你没有回话。' }
        ]
      }
    ]
  };

  /* ---------------------------------------------------------- M7 除伪部队突查
   * 原著第 145 章：除伪部队播宣传片称“伪人是不会生病的”，宣布次日进入 C 区接收愿离开的人。
   * 突查的三种处置（配合交人 / 打点 / 闭门拒绝）及数值为原型平衡改编，不冒充原著数值。 */
  const OFFICIAL_RAID = {
    night: 8,
    title: '除伪部队 · 突查',
    speaker: '灰雨披领队',
    intro: '天刚亮，楼下传来扩音器的电流声。除伪部队的灰色卡车停在西门，几名穿雨披的人正沿着楼道逐户敲门。',
    detail: '领队拿着名册站在 404 门口，目光越过你，在屋里的人身上逐个数过去：“按新鉴别法，伪人是不会生病的。我们要带一名住户下楼做筛查。”',
    cooperateImpGold: 10,
    cooperateImpRep: 3,
    cooperateHumanRep: 1,
    bribeGold: 15,
    bribeRep: -1,
    refuseRep: -5,
    refuseDoor: 10,
    note: '晨间处置一次：交出一人做筛查（随机，可能真人或伪人）、塞 15 金币打点，或拒绝并让门受一次撞击。'
  };

  /* ---------------------------------------------------------- M7 反抗军联络
   * 原著第 40 章：反抗军隔窗邀请房主对抗除伪部队，留下频道 9527；
   * 第 250 章：反抗军车队抵达 C 区“帮忙肃清伪人”，但林川对其同样保持警惕。
   * 夜数、金币/声望收益与观察加成为原型平衡改编，不冒充原著数值。 */
  const RESISTANCE = {
    name: '反抗军 · 频道 9527',
    channel: '9527',
    contactNight: 9,
    convoyNight: 12,
    radioCost: 60,
    radioAlertBonus: 1,
    contact: {
      title: '反抗军 · 门缝试探',
      speaker: '迷彩裤男人',
      intro: '天刚亮，观察窗外站着一个穿迷彩长裤、无袖兜帽背心的男人。他背后斜挎着一把枪，抬手敲了敲玻璃。',
      detail: '“我是反抗军的人。除伪部队在用活人测试实体的攻击能力，我们准备把他们从 C 区赶出去。你愿不愿意站到我们这边？”他留下一个频道：“9527，装台收音机，每天都能听到真话。你今天不答应，以后我们还会来。”',
      note: '原著第 40 章：林川隔窗回绝了邀请。这里的态度只影响后续反应与收益。'
    },
    contactActions: {
      listen: {
        label: '隔窗听完，不表态',
        hint: '声望 +1 · 立场：观望',
        rep: 1
      },
      join: {
        label: '答应入伙（仍不开门）',
        hint: '食物 +1 · 立场：倾向反抗军',
        food: 1
      },
      refuse: {
        label: '回一句“滚”，合上观察窗',
        hint: '声望 +2 · 立场：拒绝',
        rep: 2
      }
    },
    radio: {
      title: '反抗军电台 · 频道 9527',
      speaker: '频道 9527',
      intro: '收音机里，电流声后响起一个压低的女声：“这里是反抗军频道。除伪部队所说的一切并非全部真相。”',
      detail: '广播在念各区的叫门记录、伪人动向和除伪部队的车队路线。听完能记下一些能用来观察的细节。',
      note: '装好收音机后每夜可听一次：获得下夜初始观察点 +1。没有收音机时，也可以在这里花 60 金币安装。'
    },
    convoy: {
      title: '反抗军车队抵达 C 区',
      speaker: '反抗军车队',
      intro: '清晨，三辆改装装甲车碾过楼下的积水，后面跟着十余辆吉普、皮卡和近二十辆摩托车。几十个带枪的人陆续下车。',
      detail: '领头的人抬头认出了 404：“我们来了，C 区的伪人会由我们清一部分。404，你是要合作，还是继续自己守着？”',
      note: '原著第 250 章：反抗军进入 C 区肃清伪人。这里的收益与反应为原型平衡改编。'
    },
    convoyActions: {
      ally: {
        label: '与反抗军合作清剿',
        hint: '金币 +12、声望 +3；若先前答应入伙，金币再 +5',
        gold: 12, rep: 3, stanceBonusGold: 5
      },
      neutral: {
        label: '保持距离，只收情报',
        hint: '声望 +1 · 下夜初始观察点 +1',
        rep: 1
      },
      report: {
        label: '把车队位置报给除伪部队',
        hint: '金币 +20、声望 +2；若先前拒绝过，金币再 +5',
        gold: 20, rep: 2, stanceBonusGold: 5
      }
    }
  };

  /* ---------------------------------------------------------- M7 燧明公社
   * 原著第 436–448 章：林川把势力定名为“燧明幸存者公社”，
   * 并以 404 为宗主向刘峰、田顾晨的安全屋摊牌；后出现公社议事、
   * 附庸/殖民与房主终端绑定。以下数值与每日收益为原型平衡改编。 */
  const COMMUNE = {
    name: '燧明幸存者公社',
    foundingNight: 10,
    followupNight: 13,
    founding: {
      title: '燧明公社 · 定名',
      speaker: '赵斧烛 / 李凡',
      intro: '天刚亮，赵斧烛把一块锯好的木牌靠在 404 门边。“别的势力都有名字了：归真教、新人类、反抗军、房主统一阵线。咱们再被人问起，总不能还只说自己是 C 区的房主。”李凡把粉笔递过来：“叫燧明，怎么样？”',
      detail: '刘峰和田顾晨也挤在走廊里。一个说这名字听着就旺，另一个盯着你手里的房主终端。公社叫什么只是第一步；要不要把他们的安全屋一并收进来，今天得给个说法。',
      note: '原著第 436–437 章：林川势力定名燧明幸存者公社，并以 404 为宗主向刘峰、田顾晨摊牌。后续议事、抽成与每日收益为原型平衡改编。'
    },
    foundingActions: {
      charter: {
        label: '打出“燧明”的旗号',
        hint: '声望 +3 · 后续进入公社议事线',
        rep: 3,
        path: 'charter',
        text: '你把“燧明”两个字写在木牌上，挂在 404 门外。牌子不大，却足够让走廊里的人都看见。'
      },
      vassal: {
        label: '明牌收编刘峰与田顾晨的安全屋',
        hint: '金币 +10、食物 +2、声望 -2 · 后续进入宗主线',
        gold: 10,
        food: 2,
        rep: -2,
        path: 'vassal',
        text: '你把话挑明：燧明可以挂牌，但刘峰和田顾晨的安全屋得认 404 作宗主。两人脸色变了又变，最后还是把安全屋的备案推到了你面前。'
      },
      decline: {
        label: '不挂牌，继续叫 404',
        hint: '声望 +1 · 不参与公社事务',
        rep: 1,
        path: 'decline',
        text: '你把木牌推了回去：“这里还是 404。以后有人问，就照这个答。”赵斧烛没再劝，抱着牌子走了。'
      }
    },
    followup: {
      charter: {
        title: '燧明公社 · 第一次议事',
        speaker: '李凡',
        intro: '木牌挂出去没几天，走廊里来打听的房主多了起来。有人带着半袋米，有人只带着一张嘴。李凡把一本皱巴巴的名册放在桌上：“林川，公社到底怎么管，你得定个章程。”',
        detail: '“是敞开收人，还是按户抽成？要不干脆只做买卖，谁也不欠谁？”刘峰在边上补了一句：“名前头挂出去了，规矩不立，迟早要乱。”',
        note: '原著第 441、443、444 章：燧明以安全屋为成员单位，内部存在附庸与殖民关系。选项与每日收益为原型平衡改编。'
      },
      vassal: {
        title: '燧明公社 · 宗主分肉',
        speaker: '刘峰 / 田顾晨',
        intro: '天色刚亮，刘峰和田顾晨就把两串玻璃珠放在桌上。房主终端刚绑上安全屋，两人脸上的兴奋还没退。',
        detail: '“燧明公社，好听！”刘峰搓着手，“不过话得说在前头——有我们一口锅舔的，就有 404 一块儿肉吃、一口汤喝。是我们每天交份子，还是你罩着我们，也得有个说法。”',
        note: '原著第 437、441 章：林川以宗主身份要求附庸上供，并把房主终端交给刘峰。选项与每日收益为原型平衡改编。'
      }
    },
    followupActions: {
      open: {
        label: '敞开收人：公社互助',
        hint: '声望 +2 · 此后每天声望 +1',
        rep: 2,
        fate: 'open',
        text: '你在名册上画了一个圈：欢迎任何愿意守规矩的幸存者加入燧明。消息传得很快，门外的脚步声比往常多了。'
      },
      levy: {
        label: '按户抽成：粮食充公',
        hint: '食物 +3、金币 +8、声望 -2 · 此后每天食物 +1',
        food: 3,
        gold: 8,
        rep: -2,
        fate: 'levy',
        text: '你合上名册：“有你们一口锅舔的，就有 404 一块肉吃。从今天起，按户抽成。”刘峰笑了笑，没反驳。'
      },
      market: {
        label: '不设宗主：只办互助集市',
        hint: '金币 +4、声望 +1 · 此后每天金币 +1',
        gold: 4,
        rep: 1,
        fate: 'market',
        text: '你把名册推回去：“不用谁给谁磕头。燧明只做互通有无的集市，各守各屋。”'
      }
    },
    fates: {
      open: {
        label: '互助公社',
        effectText: '每日声望 +1',
        rep: 1,
        text: '燧明公社的互助名册越写越满：愿意守规矩的人，都可以在这里换到一口热饭和一条消息。',
        morningText: '天刚亮，燧明公社的互助名册上多了几行字：又有房主愿意互通消息、共守一夜。'
      },
      levy: {
        label: '按户抽成',
        effectText: '每日食物 +1',
        food: 1,
        text: '燧明公社的旗号下面压着一本账。每一户交上来的粮食，都会留一份给 404。',
        morningText: '楼下的粮袋比昨天多了一袋。燧明公社的抽成按时送到了 404 门口。'
      },
      market: {
        label: '互助集市',
        effectText: '每日金币 +1',
        gold: 1,
        text: '燧明不设宗主，只在楼下支起几张木板换货。有人用罐头换盐，也有人用消息换一顿饭。',
        morningText: '门口摆着几块零散的木板，上面用粉笔写着今日的换货价。燧明互助集市留下了一枚金币的摊位钱。'
      }
    },
    note: '燧明幸存者公社取自第 436–448 章。晨间流程、选项与持续收益为原型平衡改编，不冒充原著数值。'
  };

  /* ---------------------------------------------------------- M7 房主统一阵线
   * 原著第 431–432 章：房主统一阵线的使者前来外交，邀请 404 加入；
   * 第 479 章：董昌平代表统一阵线再次来访，提出“平等互助”。
   * 会面流程、收益与关系数值为原型平衡改编，不冒充原著数值。 */
  const UNITED_FRONT = {
    name: '房主统一阵线',
    firstNight: 15,
    secondNight: 18,
    pactAlertBonus: 1,
    contact: {
      title: '房主统一阵线 · 使者来访',
      speaker: '刘畅 / 阵线使者',
      intro: '天亮后，楼下停着两辆贴了统一标识的面包车。一个衣着整齐的年轻人站在 404 门外，递上一张折得方方正正的名片：“我是房主统一阵线的联络员。我们想和 C 区的房主谈一谈。”',
      detail: '刘畅把名片翻过来看了看，低声说：“他们已经在附近几个安全屋挂上旗子，说是要联合所有房主。先听听他们想要什么，再决定让不让他们进门。”',
      note: '原著第 431–432 章：统一阵线派人前来外交，并邀请林川一方加入。这里的流程与数值为平衡改编。'
    },
    contactActions: {
      receive: {
        label: '让刘畅接待，听听他们怎么说',
        hint: '声望 +2 · 进入第二次会面',
        rep: 2,
        relation: 'contact',
        text: '刘畅把人请到门口，隔着门链听完对方的来意。统一阵线想要 404 加入他们，至少先保持往来。'
      },
      probe: {
        label: '只谈情报，不承诺任何事',
        hint: '声望 +1 · 保持距离',
        rep: 1,
        relation: 'probe',
        text: '你没有让人进门，只让刘畅隔门交换了几句各区的情报。对方留下联系方式，说改日再来。'
      },
      refuse: {
        label: '闭门拒绝，不与他们来往',
        hint: '声望 +1 · 立场：警惕',
        rep: 1,
        relation: 'wary',
        text: '你把名片从门缝递了回去：“404 不参加任何阵线。”门外的人沉默片刻，转身上了车。'
      }
    },
    second: {
      title: '房主统一阵线 · 第二次会面',
      speaker: '董昌平',
      intro: '三天后，统一阵线的车队又来了。这次下车的是董昌平，他挺着肚子站在 404 门口，笑得很熟络：“林大人，我是代表房主统一阵线，来和燧明谈平等互助的。”',
      detail: '刘畅把茶缸放在门边。董昌平压低声音：“阵线里已经有十几家房主。加入我们，大家互相照应；不想加入，也可以只签一份互助协定。当然，要是有人在外头拆阵线的台，我们也不会坐着不管。”',
      note: '原著第 479 章：董昌平代表房主统一阵线前来，提出平等互助；第 432 章首次邀请加入。关系走向与收益为平衡改编。'
    },
    secondActions: {
      join: {
        label: '加入房主统一阵线',
        hint: '金币 +14、食物 +2、声望 +3 · 成为阵线成员',
        gold: 14,
        food: 2,
        rep: 3,
        relation: 'member',
        text: '你答应加入房主统一阵线。董昌平当场让人搬来两袋物资和一袋金币，又把一面阵线小旗插在了 404 门口的墙缝里。'
      },
      pact: {
        label: '只签平等互助协定',
        hint: '金币 +5、声望 +2 · 下夜初始观察 +1',
        gold: 5,
        rep: 2,
        relation: 'pact',
        text: '你只在一份互不吞并、互通情报的协定上签了字。董昌平笑容淡了些，还是留下一袋金币和一句“以后常来往”。'
      },
      expose: {
        label: '回绝并提醒其他房主提防他们',
        hint: '声望 +4 · 若先前拒绝过，再 +1',
        rep: 4,
        bonusRepWary: 1,
        relation: 'refuse',
        text: '你把董昌平的话原样复述给群里的房主，提醒他们别把门槛和物资都交出去。统一阵线的车队在楼下停了很久，才掉头离开。'
      }
    },
    relations: {
      member: {
        label: '阵线成员',
        text: '404 挂上了统一阵线的小旗。从今往后，阵线的车队会认得这扇门；至于这份“照应”要付出什么，还没人说得清。'
      },
      pact: {
        label: '平等互助',
        text: '404 没有加入阵线，只签了一纸互不吞并的协定。双方都留了后路，也都不想先撕破脸。'
      },
      refuse: {
        label: '保持警惕',
        text: '404 没有给统一阵线留门。你提醒了其他房主，但阵线的车队仍在 C 区外围活动。'
      }
    },
    note: '房主统一阵线取自第 431–432、479 章。来访夜数、收益与关系数值为原型平衡改编，不冒充原著数值。'
  };

  /* ------------------------------------------------- 新人类 / 旧人类
   * 原著第 343–345 章：除伪部队来到厂房，随后出现“人奸”与
   * “新人类 / 旧人类”的阵营撕裂。新人类向人类招揽“合作户”，
   * 索取不肯归顺者的名单，以物资换投名状。
   * 触发夜数、选项收益、每晨供给与清算流程均为原型平衡改编。 */
  const NEW_HUMANS = {
    name: '新人类 / 旧人类',
    firstNight: 20,
    secondNight: 23,
    reckoningNight: 26,
    dailyFood: 1,
    dailyRep: -1,
    contact: {
      title: '新人类 · 旧人类宣言',
      speaker: '罗晓东 / 新人类宣讲员',
      intro: '天亮后，楼下的扩音器响了。一个自称“新人类”的男人在广播里说：伪人不是怪物，是进化；真正该被淘汰的，是还守着旧规矩的旧人类。',
      detail: '一张传单从门缝塞进来，上面写着：交出一份不肯归顺的旧人类名单，就能成为“合作户”，每天领取供给。刘畅把传单按在桌上：“他们要的不是名单，是让我们自己人咬自己人。”',
      note: '原著第 343–345 章：除伪部队来到厂房，随后出现“人奸”与“新人类 / 旧人类”对立。本切片取其阵营招揽与互相举报的冲突，时点、流程与数值为平衡改编。'
    },
    contactActions: {
      reject: {
        label: '撕掉传单，公开承认自己是旧人类',
        hint: '声望 +3 · 立场：旧人类',
        rep: 3,
        stance: 'old',
        text: '你把传单撕成两半，当着走廊里几个人的面扔进垃圾桶：“404 是旧人类。谁想当新人类，别敲这扇门。”'
      },
      listen: {
        label: '收下传单，听听他们开什么条件',
        hint: '进入第二次会面 · 立场：观望',
        stance: 'curious',
        text: '你把传单折好塞进口袋，没有回应广播。新人类的人没有催你，只说三天后会再来听答复。'
      },
      report: {
        label: '把传单交给其他房主，提醒他们提防人奸',
        hint: '声望 +2 · 立场：揭发',
        rep: 2,
        stance: 'whistleblower',
        text: '你把传单上的条件逐条念给群里的房主听，提醒他们别把邻居的门牌号写出去。很快，几户人家门口都贴出了“拒绝新人类”的纸条。'
      }
    },
    second: {
      title: '新人类 · 合作户挂牌',
      speaker: '罗晓东 / 新人类宣讲员',
      intro: '三天后的清晨，罗晓东亲自站在 404 门外。他一手提着一袋食物，一手举着一块刷了白漆的木牌：“旧人类撑不了多久了。挂上它，404 就是新人类的合作户。晚上有我们照应，白天有我们供给。”',
      detail: '他把一张空白名单放在门槛上：“只要写下几户不肯合作的门牌号，就算投名状。当然，也可以只换点物资——不过，新人类不养骑墙的人。”刘畅站在你身后，没有出声。',
      note: '原著第 344–345 章：新人类以“进化”与生存为话术招揽人类，要求用人命与背叛作投名状。挂牌、供给与后续清算为平衡改编。'
    },
    secondActions: {
      collaborate: {
        label: '挂上“新人类合作户”的牌子，交出旧人类名单',
        hint: '金币 +18、食物 +3 · 声望 -5 · 每晨食物 +1、声望 -1',
        gold: 18,
        food: 3,
        rep: -5,
        stance: 'collaborator',
        collaborator: true,
        text: '你接过白漆木牌，挂在门边。罗晓东把金币和食物推过门槛，又当着你的面拨通了一个号码：“404 愿意合作。名单，稍后送来。”刘畅别过脸，没再看你。'
      },
      trade: {
        label: '只换物资，不交名单',
        hint: '金币 +6、食物 +1 · 立场：周旋',
        gold: 6,
        food: 1,
        stance: 'hedger',
        text: '你收下了物资，却把那张空白名单推了回去。罗晓东笑了笑：“骑墙的人，最后两边都不会收。”他提着空名单走了。'
      },
      defy: {
        label: '烧掉名单，当场拒绝',
        hint: '声望 +4 · 先前立场坚定再 +2',
        rep: 4,
        bonusRepFirm: 2,
        stance: 'defiant',
        text: '你当着罗晓东的面点燃名单，把灰烬踩在门槛下。他脸上的笑慢慢没了：“旧人类总是这样，以为守住一扇门就能守住什么。”'
      }
    },
    reckoning: {
      title: '新人类 · 名单清算',
      speaker: '旧人类邻居',
      intro: '又过了三天，C 区开始有人失踪。几个蒙着脸的旧人类站在 404 门外，手里攥着从新人类手里流出来的名单：“404 也签了字。今天要么把牌子摘了，要么我们就把这扇门当人奸的门砸。”',
      detail: '罗晓东站在走廊另一头，像是在看一场戏。他说得很轻：“合作户的供给不会断。当然，要看你有没有胆量继续拿。”',
      note: '对照原著“人奸 / 旧人类”的阵营撕裂续写；清算流程与数值为平衡改编，落到资源、声望与是否继续合作。'
    },
    reckoningActions: {
      break: {
        label: '公开摘下木牌，退还 10 金币',
        hint: '金币 -10 · 声望 +3 · 终止合作',
        costGold: 10,
        rep: 3,
        stance: 'penitent',
        endCollaboration: true,
        text: '你把白漆木牌从门边摘下来，当众踩成两截，又把一袋金币推回给罗晓东。旧人类人群里有人低声骂了一句，但没有再砸门。'
      },
      hide: {
        label: '关门不露面，装作没参与过',
        hint: '声望 -1 · 继续合作',
        rep: -1,
        stance: 'collaborator',
        collaborator: true,
        text: '你把门链扣紧，屋里的人谁也不许出声。门外骂了很久，终于散了。第二天早上，一袋食物照旧放在门口。'
      },
      doubleDown: {
        label: '继续替新人类办事，收下保护费',
        hint: '金币 +12 · 声望 -4 · 继续合作',
        gold: 12,
        rep: -4,
        stance: 'zealot',
        collaborator: true,
        text: '你打开门，把一张新的名单交了出去。罗晓东数出一袋金币，拍了拍你的肩：“欢迎成为新人类。旧人类那边，我会替你处理。”'
      }
    },
    stances: {
      old: {
        label: '旧人类',
        text: '你没有给新人类留门。传单被撕碎，扔进了走廊尽头的垃圾桶。'
      },
      curious: {
        label: '观望',
        text: '你留下了传单，但没答应任何事。新人类的人说，过几天会再来。'
      },
      whistleblower: {
        label: '揭发人奸',
        text: '你把传单交给了其他房主。C 区门口很快多了几道涂鸦：“新人类合作户，滚出去。”'
      },
      collaborator: {
        label: '新人类合作户',
        text: '404 门口挂着一块白漆木牌。邻居经过时会停下看一眼，然后把门关得更紧。'
      },
      hedger: {
        label: '周旋',
        text: '你只从新人类手里换了一回物资，没有交名单，也没有公开撕破脸。'
      },
      defiant: {
        label: '烧掉名单',
        text: '名单已经变成门槛下的一撮灰。新人类的人临走前记住了 404 的门牌。'
      },
      penitent: {
        label: '断绝合作',
        text: '你公开摘下了合作户木牌，把物资退了回去。门口的灰烬还在，但至少门又像一扇人住的门。'
      },
      zealot: {
        label: '新人类清道夫',
        text: '你没有回头。名单上的门牌号一间间暗下去，404 门口的供给却一天比一天准时。'
      }
    },
    note: '新人类 / 旧人类取自第 343–345 章。造访夜数、选项收益、合作户供给与清算均为原型平衡改编，不冒充原著数值。'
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
    },
    3: {
      featureId: 'burn_black',
      truthful: true,
      text: '18:00 官方播报：从今日起，处决想要混入房间的伪人，每名奖励 10 金币；各区域的击杀榜将于明日房主群公布。\n除伪应急部队将进入各区域搜查，请所有房主配合，违抗者将受罚。\n新特征：有些伪人替代了被高温烧死的人类，身上会出现烧伤或大面积黑块。\n官方通知：今晚将有 5 名来访者。',
      warn: '记住：播报说 5 名，不代表门外的“人”只有 5 个。',
      holdMs: 8000
    },
    8: {
      featureId: 'fever_sick',
      truthful: true,
      text: '18:00 官方宣传片：除伪部队抵达 C 区前，先播放了 B 区的“安全样本”。\n画面里的主持人衣服皱着，袖口沾着发黑的血，说话时一直往镜头后面瞟。\n“B 区由两栋连廊楼组成：一层是武装车队，二三层有图书馆和健身房，三四层是居住区，连着异常楼的五六层如今也住了人。”\n宣传片公布新鉴别法：伪人是不会生病的。\n官方通知：明日除伪部队将进入 C 区，愿意离开的人请到楼下等待。',
      warn: '发热、咳嗽这样的病容，反而是真人线索。天亮后，除伪部队会来“筛查”。',
      holdMs: 10000
    }
  };

  /* ------------------------------------------------------------ 夜晚节奏表 */
  const NIGHTS = [
    { night: 1, visitors: 2, impostorRate: 0.50, accuracy: null, teach: '牙齿', event: null },
    { night: 2, visitors: 3, impostorRate: 0.33, accuracy: null, teach: '牙齿会骗人 · 强光下针尖瞳孔', event: null },
    { night: 3, visitors: 5, impostorRate: 0.85, accuracy: null, teach: '烧伤黑块 · 击杀奖励 10', event: null },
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
    { id: 'workshop', name: '工匠房', cost: 60, desc: '解锁工匠与探索岗位，可把废料做成金币或外出搜集物资' },
    { id: 'lighting', name: '照明', cost: 25, desc: '观察必定给出完整信息，并解锁观察岗位' },
    { id: 'radio', name: '收音机', cost: 60, desc: '提前一夜听到播报（可能被篡改）' },
    { id: 'clinic', name: '医务室', cost: 80, desc: '夜半伤亡减半' },
    { id: 'combat', name: '战斗区域', cost: 50, desc: '解锁战斗值守岗位与炮塔建造（平衡改编）' },
    { id: 'searchlight', name: '探照灯', cost: 90, unlockNight: 8, desc: '夜袭时炮塔每发伤害 +2，伪人撞门伤害 −2（平衡改编）' }
  ];

  /* ------------------------------------------------------------ 幸存者岗位
   * 框架参考原著第 41/91 章招募商店与第 96 章工匠房；数值为平衡改编。 */
  const JOBS = [
    { id: 'idle', name: '待命', desc: '不安排固定岗位', facility: null, basis: '平衡改编' },
    { id: 'guard', name: '守夜', desc: '天亮时修复 2 点门耐久（每名守夜人）', facility: null, basis: '平衡改编' },
    { id: 'kitchen', name: '帮厨', desc: '天亮时额外获得 2 份食物', facility: 'kitchen', basis: '平衡改编' },
    { id: 'clinic', name: '护理', desc: '夜半伤亡概率降至 5%；天亮时 +1 声望', facility: 'clinic', basis: '平衡改编' },
    { id: 'craft', name: '工匠', desc: '天亮时带回 2 金币', facility: 'workshop', basis: '平衡改编' },
    { id: 'combat', name: '战斗值守', desc: '夜袭时每座炮塔每发基础伤害 +2；战斗专长 +2、等级 ≥2 再 +1', facility: 'combat', basis: '平衡改编' },
    { id: 'scout', name: '观察', desc: '夜里盯紧门外；每名观察者让当晚警觉 +1（最多 +2）', facility: 'lighting', basis: '平衡改编' },
    { id: 'explore', name: '探索', desc: '天亮前外出搜集物资；带回食物、金币或弹药，有概率受伤', facility: 'workshop', basis: '平衡改编' }
  ];

  const RECRUIT_POOL = [
    { id: 'lin_yue', name: '林月', profession: '护士', specialty: 'clinic', level: 2, trait: '细心', loyalty: 75, cost: 25 },
    { id: 'lao_chen', name: '老陈', profession: '厨师', specialty: 'kitchen', level: 1, trait: '手稳', loyalty: 65, cost: 20 },
    { id: 'a_mu', name: '阿木', profession: '木匠', specialty: 'craft', level: 2, trait: '沉默', loyalty: 60, cost: 30 },
    { id: 'zhao_tie', name: '赵铁', profession: '守夜人', specialty: 'guard', level: 2, trait: '不睡', loyalty: 80, cost: 22 },
    { id: 'chen_mo', name: '陈默', profession: '高中生', specialty: 'guard', level: 1, trait: '跑得快', loyalty: 55, cost: 15 },
    { id: 'liu_shi', name: '刘师傅', profession: '电工', specialty: 'craft', level: 2, trait: '省料', loyalty: 58, cost: 28 },
    { id: 'he_yong', name: '何勇', profession: '保安', specialty: 'combat', level: 2, trait: '手稳', loyalty: 70, cost: 32 }
  ];
  const RECRUIT_RULES = {
    offerCount: 3,
    note: '招募商店框架参考原著第 41/91 章；候选人与成本为平衡改编。'
  };

  /* ---------------------------------------------------------------- 经济锚 */
  const ECONOMY = {
    start: { gold: 0, food: 24, capacity: 4, occupants: 1, reputation: 50, doorLevel: 1 },
    rewards: { shelterHuman: 10, killImpostor: 10, nightSurvive: 2 },
    costs: { foodPerPerson: 1, foodPrice: 1, doorRepairPer10: 5 },
    rep: { shelterHuman: 3, killImpostor: 5, rejectHuman: -5, killHuman: -30, timeout: -2, min: 0, max: 100 },
    penalty: { killHumanGold: -50, killHumanVisitorCut: 0.3, starveAccuracy: -0.15 },
    ammo: { shotgunPerNight: 2 }
  };

  /* ------------------------------------------------------------ 战斗区域与炮塔
   * 原著第 15–16 章出现弓箭塔，第 50/140/212 章继续升级；这里的距离、射速与费用
   * 均为原型平衡改编数值。upgradeCost 表示“升到该等级”的费用，unlockNight 表示
   * 该等级从哪个夜晚开始可升级。 */
  const TURRETS = {
    maxCount: 2,
    unlockNight: 6,
    buildCost: 60,
    upgradeCost: 60, // 兼容旧代码与基础升级说明
    enemyHp: 12,
    combatJobBonus: 2,
    combatSpecialtyBonus: 2,
    combatLevelBonus: 1,
    ammoLabel: '弹药',
    ammoPack: 12,
    ammoPackCost: 5,
    searchlightDamageBonus: 2,
    searchlightBreachReduction: 2,
    levels: [
      { level: 1, id: 'archer', name: '弓箭塔', unlockNight: 6, upgradeCost: 0, damage: 5, shots: 3, ammoMax: 9, desc: '基础炮塔：3 连发，每发 5 伤害，弹药上限 9' },
      { level: 2, id: 'reinforced_archer', name: '加固弓箭塔', unlockNight: 6, upgradeCost: 60, damage: 8, shots: 4, ammoMax: 12, desc: '加固箭槽：4 连发，每发 8 伤害，弹药上限 12' },
      { level: 3, id: 'rifle', name: '步枪炮塔', unlockNight: 10, upgradeCost: 120, damage: 14, shots: 6, ammoMax: 24, desc: '第 10 夜解锁：6 连发，每发 14 伤害，弹药上限 24' },
      { level: 4, id: 'machinegun', name: '机枪炮塔', unlockNight: 16, upgradeCost: 220, damage: 9, shots: 18, ammoMax: 72, desc: '第 16 夜解锁：18 连发，每发 9 伤害，弹药上限 72' },
      { level: 5, id: 'three_star_archer', name: '三星弓箭塔', unlockNight: 24, upgradeCost: 320, damage: 20, shots: 10, ammoMax: 50, desc: '第 24 夜解锁：10 连发，每发 20 伤害，弹药上限 50' }
    ],
    note: '战斗区域、探照灯、炮塔升级链与战斗值守岗位均为原型平衡改编；基础炮塔第 6 夜解锁，步枪/机枪/三星塔分别第 10/16/24 夜解锁。'
  };

  /* ------------------------------------------------------------ 苍白男事件 */
  const PALE_MAN = {
    id: 'pale_man',
    name: '瘦长苍白男',
    tagline: '神秘访客',
    triggerAfterNight: 2,
    durationMs: 30000,
    question: '林川先生，请您如实回答我的问题——您的房子里面，有除了您以外的人吗？',
    prompt: '门外传来有节奏的敲门声。系统提示：神秘访客抵达。请在 30 秒内开门迎接，否则访客将无视防御强行进入。',
    options: [
      { id: 'yes', label: '有。屋里还有别人。' },
      { id: 'no', label: '没有。只有我一个。' },
      { id: 'silence', label: '沉默，不回答。' }
    ],
    revisitDelayNights: 2,
    revisitNeed: 2,
    schedule: [
      {
        night: 4, need: 2, noImpostors: false, gapDays: 2,
        heading: '两天后，他又来了',
        prompt: '两天后。门外又传来有节奏的敲门声。系统提示：神秘访客抵达。请在 30 秒内开门迎接，否则访客将无视防御强行进入。',
        question: '林川先生，两天前我说过会再来。现在，这间屋子里有两位或以上的住客吗？'
      },
      {
        night: 9, need: 4, noImpostors: true, gapDays: 5,
        heading: '五天后，第二次测试',
        prompt: '五天后。门外的走廊比往常更安静。系统提示：神秘访客抵达。请在 30 秒内开门迎接，否则访客将无视防御强行进入。',
        question: '五天了。屋里要有四位住客，而且这四个人里，不能有任何一个伪人。您做到了吗？'
      },
      {
        night: 14, need: 10, noImpostors: true, gapDays: 5,
        heading: '五天后，第三次测试',
        prompt: '五天后。敲门声不疾不徐，像是早已知道屋里的人数。系统提示：神秘访客抵达。请在 30 秒内开门迎接，否则访客将无视防御强行进入。',
        question: '这一次，我要看到十位住客，其中不能有任何一个伪人。您做到了吗？'
      },
      {
        night: 29, need: 30, noImpostors: true, gapDays: 15,
        heading: '十五天后，最后的测试',
        prompt: '十五天后。走廊尽头那个高得离谱的身影再次抬起手。系统提示：神秘访客抵达。请在 30 秒内开门迎接，否则访客将无视防御强行进入。',
        question: '三十位住客，一个伪人都不许有。这是最后的测试。您做到了吗？'
      }
    ],
    bossNight: 7,
    bossNeed: 4,
    bossNoImpostors: true,
    bossPrompt: '第 7 夜结算后，走廊里的灯忽然全灭了。脚步声停在门外——比任何访客都更轻、更慢。系统提示：第 7 夜 Boss · 苍白男试炼。请在 30 秒内开门迎接，否则他将强行进入。',
    bossQuestion: '第 7 夜的试炼：让我看到四位住客，而且屋里不能有任何一个伪人。你做到了吗？',
    portrait: 'assets/art/pale-man.png'
  };

  /* M3：两名以上已进屋伪人会在凌晨三点实体化，需要短流程清查。 */
  const ENTITY = {
    minImpostors: 2,
    maxMistakes: 1,
    title: '凌晨三点 · 它们坐起来了',
    intro: '床板同时发出一声轻响。屋里有两个东西坐了起来，脖子转动的角度不像人。手电光扫过几张脸——你必须在天亮前把混在屋里的伪人揪出来。',
    successText: '最后一声脆响停下。黑色黏稠的血从床沿淌到地上，屋里重新安静下来。',
    failureText: '你拽起了一个人。鲜红的血溅在手背上。真正的伪人从你背后站了起来。'
  };

  /* M3 第二切片：房间保护与毒素
   * 原著第 100 章：门升到五级后可选 2 个重要房间，每个重要房间最多 5 人；
   * 连同房主所在宿舍最多 15 人可避免隔间伪人夜间袭击，普通隔间不受保护。
   * 伪人行动前释放毒素，吸入者陷入深睡，常在醒来后才发现尸体。
   * 容量口径、概率与数值为平衡改编。 */
  const ROOMS = [
    {
      id: 'main', name: '主宿舍', capacity: 5, protected: true, fixed: true,
      desc: '林川所在宿舍，始终受保护；最多 5 人。'
    },
    {
      id: 'r1', name: '重要房间 A', capacity: 5, protected: true, important: true, unlockDoorLevel: 5,
      desc: '门耐久升到五级后可启用，最多保护 5 人。'
    },
    {
      id: 'r2', name: '重要房间 B', capacity: 5, protected: true, important: true, unlockDoorLevel: 5,
      desc: '门耐久升到五级后可启用，最多保护 5 人。'
    },
    {
      id: 'common', name: '普通隔间', capacity: null, protected: false,
      desc: '不受保护；隔间里的伪人夜间更容易袭击这里。'
    }
  ];
  const ROOM_RULES = {
    maxImportant: 2,
    protectCapacity: 5,
    unlockDoorLevel: 5,
    note: '房间容量按原著第 100 章“主宿舍 + 2 个重要房间 × 5 人”口径；具体概率为平衡改编。'
  };
  const TOXIN = {
    baseChance: 0.45,
    lightingReduction: 0.15,
    clinicReduction: 0.10,
    minChance: 0.10,
    unprotectedKillBonus: 0.15,
    note: '伪人夜间行动前释放毒素，使普通隔间住客深睡；释放概率与夜杀加成为平衡改编。'
  };

  /* M5 第四切片：建筑层级与楼层迁移
   * 原著第 10 夜（前 10 夜节奏）迁入第二层；原著第 26 章出现建筑第三层。
   * 费用、每层床位上限与解锁夜数为平衡改编；每层按当前床位等级独立提供容量。
   */
  const BUILDING = {
    floorCapacityNote: '每层容量 = 当前床位等级容量（单人床 ×4 / 双层床 / 通铺 / 分区宿舍）',
    unlockBedHint: '扩建后总床位上限按当前床位等级 × 已开放楼层数计算',
    floors: [
      { floor: 1, name: '一层', cost: 0, unlockNight: 1, basis: '初始楼层' },
      { floor: 2, name: '二层', cost: 120, unlockNight: 10, basis: '前 10 夜节奏第 10 夜迁入第二层；费用为平衡改编' },
      { floor: 3, name: '三层', cost: 300, unlockNight: 26, basis: '原著第 26 章建筑第三层；费用与夜数为平衡改编' }
    ]
  };

  /* M6 首切片：夜间探索窗口（平衡改编：晨间派队，当夜离家，次日天亮结算） */
  const EXPLORATION = {
    teamMax: 2,
    maps: [
      {
        id: 'supermarket',
        name: '学校地下超市',
        desc: '货架半空，冷柜在暗处嗡嗡作响。可以带回食物和金币，也可能撞上在货架间游荡的伪人。',
        unlockNight: 2,
        costFood: 2,
        minTeam: 1,
        maxTeam: 2,
        success: { food: 4, gold: 10 },
        partial: { food: 2, gold: 4 },
        danger: { food: 1, gold: 0 },
        threat: '货架后面的伪人',
        note: '首切片：队员离家期间不参与守门、岗位、战斗与屋内袭击；次日天亮结算并返回。'
      },
      {
        id: 'corridor',
        name: '无尽长廊',
        desc: '楼层的走廊像被折叠过。每扇门都一模一样，脚步声却越来越近。',
        unlockNight: 4,
        costFood: 3,
        minTeam: 1,
        maxTeam: 2,
        success: { food: 3, gold: 14, ammo: 3 },
        partial: { food: 2, gold: 6, ammo: 0 },
        danger: { food: 0, gold: 0, ammo: 0 },
        threat: '走廊深处的伪人',
        plans: [
          { id: 'steady', name: '贴墙慢走', desc: '不追声音，只找能打开的门。', goodMod: 0.12, rewardMult: 1, deathChance: 0.25, eventText: '你们贴着墙数门牌，最后在死路尽头摸到一间没上锁的储物间。' },
          { id: 'follow', name: '追着脚步声', desc: '那串脚步总慢半拍。追上去看看。', goodMod: -0.14, rewardMult: 1.25, deathChance: 0.5, eventText: '你们追着脚步声绕过三个拐角，才发觉那声音一直在自己身后。' }
        ],
        note: '无尽长廊路线二选一：贴墙慢走更稳；追着脚步声收益更高，但更容易撞上伪人。'
      },
      {
        id: 'room403',
        name: '403 房',
        desc: '403 的房主把物资堆满了客厅，门口有人轮守。灯亮得反常，屋里像在庆祝什么。',
        unlockNight: 6,
        costFood: 4,
        minTeam: 1,
        maxTeam: 2,
        success: { food: 5, gold: 22, ammo: 6 },
        partial: { food: 2, gold: 10, ammo: 2 },
        danger: { food: 0, gold: 0, ammo: 0 },
        threat: '403 房主的打手',
        plans: [
          { id: 'stealth', name: '趁夜撬锁', desc: '避开正门，从侧窗翻进 403；更稳，但拿不了大件。', goodMod: 0.08, rewardMult: 1, deathChance: 0.22, eventText: '楼道声控灯坏了。你们摸到 403 侧窗，里面的人正围着茶几数物资。' },
          { id: 'raid', name: '正面踹门', desc: '趁屋里人没反应过来，一脚踹开防盗门；拿得多，动静也大。', goodMod: -0.12, rewardMult: 1.35, deathChance: 0.45, eventText: '你们一脚踹开 403 的防盗门。屋里几个打手愣了一下，随即抓起了手边的武器。' }
        ],
        note: '403 房主盘踞的屋子：屋内物资多但看守不少；撬锁更稳，踹门收益更高但更难全身而退。原著第 127–130 章的 403 房主与打手为原型，数值与概率为平衡改编。'
      },
      {
        id: 'factory',
        name: '城郊厂房',
        desc: '旧厂区被改成了仓库和临时据点。车间里堆着打包物资与军械箱，驻厂巡逻队的手电光在铁窗间来回扫动。',
        unlockNight: 8,
        costFood: 5,
        minTeam: 1,
        maxTeam: 2,
        success: { food: 6, gold: 30, ammo: 8 },
        partial: { food: 3, gold: 14, ammo: 4 },
        danger: { food: 0, gold: 0, ammo: 0 },
        threat: '除伪部队的驻厂巡逻队',
        plans: [
          { id: 'sneak', name: '绕后摸仓库', desc: '避开正门与巡逻队，从厂房后墙摸进仓库；更稳，只能拿走已经打包的货物。', goodMod: 0.06, rewardMult: 1, deathChance: 0.24, eventText: '你们贴着厂房外墙绕到仓库后门，里面堆着已经打好包的物资，巡逻的手电光从铁窗外扫过。' },
          { id: 'raid', name: '闯进守卫区', desc: '趁换岗冲进车间抢军械箱；能拿到更多弹药，但会惊动驻厂巡逻队。', goodMod: -0.16, rewardMult: 1.4, deathChance: 0.5, eventText: '你们趁换岗冲进厂房车间，撬开军械箱的动静很快引来了驻厂巡逻队。' }
        ],
        note: '城郊厂房取自第 343 章除伪部队来到厂房的情节：这里有打包物资、军械与战俘，也驻扎着巡逻队。战俘支线暂不展开；数值与概率为平衡改编。'
      },
      {
        id: 'anomaly',
        name: '畸变区域',
        desc: '沙尘暴吞没了整片荒原，流沙与沙虫藏在黄沙下面。破锋军尖刀排只探明了三分之二的道路，剩下的路要你们自己走。',
        unlockNight: 10,
        costFood: 6,
        minTeam: 1,
        maxTeam: 2,
        success: { food: 4, gold: 36, ammo: 10 },
        partial: { food: 2, gold: 16, ammo: 4 },
        danger: { food: 0, gold: 0, ammo: 0 },
        threat: '流沙里的沙虫',
        plans: [
          { id: 'marker', name: '沿标记探路', desc: '踩着破锋军尖刀排留下的标记走，避开流沙和沙暴中心；更稳，只能捡路上散落的物资。', goodMod: 0.08, rewardMult: 1, deathChance: 0.28, eventText: '你们沿着尖刀排留下的标记绕过流沙区，顶着风沙摸进畸变区域的外围。' },
          { id: 'storm', name: '强穿沙暴', desc: '顶着沙暴闯进未探明的三分之一；能带回更多物资，也可能惊动藏在沙下的沙虫。', goodMod: -0.16, rewardMult: 1.45, deathChance: 0.55, eventText: '你们顶着沙暴闯进未探明的区域，脚下的沙地突然鼓起，一条沙虫破沙而出。' }
        ],
        note: '畸变区域取自第 505、508、509、510、511 章：蒲公英车队提供异常坐标，破锋军尖刀排探明约三分之二道路，途中遭遇流沙、沙暴与沙虫。收益、概率与死亡率为平衡改编。'
      }
    ],
    note: '夜间探索为平衡改编：第 2 夜起可在晨间工棚派队，次日天亮带回物资并承担受伤/死亡风险。'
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
    KILL_BOARD, OWNER_GROUP, OFFICIAL_RAID, RESISTANCE, COMMUNE, UNITED_FRONT, NEW_HUMANS, PALE_MAN, ENTITY, ROOMS, ROOM_RULES, TOXIN, BUILDING, EXPLORATION,
    PLACES, CROSS, SCENES, BROADCAST_RIGHT, BROADCAST_WRONG, NIGHT_BROADCASTS,
    NIGHTS, TIERS, DOORS, BEDS, FACILITIES, JOBS, RECRUIT_POOL, RECRUIT_RULES, ECONOMY, TURRETS, TEXT
  };
});
