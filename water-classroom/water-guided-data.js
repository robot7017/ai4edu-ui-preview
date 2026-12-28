// Data for the Parallel Progressive Guided Version (/water-microscope-guided):
// 1. Adaptive Error-Targeted Dimension Drill Bank (with per-option misconception
//    explanations + multi-item targeted remediation pools).
// 2. Ultra-concise, high-retention 8-organism cards with on-demand collapsible
//    "为什么可以指示水质？" (Deep Mechanism) and "防坑指南" (Pitfall Guide).

export const DIMENSION_LABELS = {
  physical: '物理角度',
  chemical: '化学角度',
  biological: '生物角度'
};

export const STARTER_DRILLS = [
  {
    id: 'core-phys',
    stem: '用透明度盘测量天鹅小河能看清多深的水底，并记录当时水温 21°C、水色微黄。这属于哪个检测角度？',
    answer: 'physical',
    correctExplain: '判断准确！透明度、水温与水色反映的都是水体本身的光学和热学物理状态。',
    wrongExplain: {
      chemical: '易混提醒：虽然动用了测量工具，但“透明度、水温、颜色”并没有测量水里溶解了什么化学分子或离子，它们属于【物理角度】。',
      biological: '易混提醒：水色微黄可能是泥沙也可能是藻类，单记录“透明度、水温和肉眼水色”描述的还是【物理外观】，还没去鉴定活体生物本身哦！'
    }
  },
  {
    id: 'core-chem',
    stem: '用便携检测仪测出水中溶解氧（DO）为 7.6 mg/L，且氨氮、磷酸盐营养盐浓度偏高。这属于哪个检测角度？',
    answer: 'chemical',
    correctExplain: '非常稳！溶解在水里的氧分子（DO）和氮、磷无机盐浓度，都属于水体化学成分指标。',
    wrongExplain: {
      biological: '高频易错点！很多同学一见“溶解氧”就想到鱼虫呼吸而误选生物——但这里测的是“水里溶解了多少毫克氧气分子和营养盐”，测物质浓度属于【化学角度】！',
      physical: '易混提醒：氧气分子、氨氮和磷酸盐完全溶解在水中，肉眼看不见浑浊，测这些溶解物质的含量属于【化学角度】。'
    }
  },
  {
    id: 'core-bio',
    stem: '在光学显微镜下观察一滴河水，统计其中硅藻、钟虫和草履虫的种类组成与数量比例。这属于哪个检测角度？',
    answer: 'biological',
    correctExplain: '答对了！直接调查水里活体微观居民的种类与群落结构，正是【生物角度】的核心。',
    wrongExplain: {
      physical: '易混提醒：虽然是通过显微镜“用眼睛看”，但观察对象不是泥沙颗粒，而是活生生的水下微观生命群落，因此属于【生物角度】！',
      chemical: '易混提醒：这里没有加化学显色试剂测离子浓度，而是观察活体藻类与原生动物，属于【生物角度】。'
    }
  }
];

export const REMEDIATION_DRILLS = {
  physical: [
    {
      id: 'rem-phys-1',
      badge: '物理强化例题',
      stem: '凑近水样闻到一股泥土气息，摇晃水瓶后看到褐色细砂颗粒在 10 秒内沉入瓶底。这属于哪方面特征？',
      answer: 'physical',
      correctExplain: '对啦！气味与不溶性泥沙颗粒的沉降快慢，都不涉及化学成分测定或活体生物鉴定，属于【物理角度】。',
      wrongExplain: {
        chemical: '泥沙没有溶解也没有发生化学反应，闻气味和看颗粒沉降属于【物理感官性状】。',
        biological: '沉底的是无生命的褐色细砂颗粒，还没有观察到活体生物，属于【物理角度】。'
      }
    },
    {
      id: 'rem-phys-2',
      badge: '物理强化例题',
      stem: '站在连桥上用浮标测算天鹅小河表层水流速度为 0.2 m/s，并利用浊度计测水中悬浮物对光线的散射强度。',
      answer: 'physical',
      correctExplain: '掌握扎实！流速（力学运动）与浊度（光线散射）都是典型的【物理角度】指标。',
      wrongExplain: {
        chemical: '浊度计测的是光线被悬浮微粒散射的光学强弱，并未测定具体化学元素或酸碱度，属于【物理角度】。',
        biological: '流速和光线散射度描述的是水体物理环境，不属于生物群落检测。'
      }
    }
  ],
  chemical: [
    {
      id: 'rem-chem-1',
      badge: '化学强化例题',
      stem: '向清澈的水样中滴加显色试剂并放入比色管，测出水中总磷（磷酸盐）与硝酸盐含量超标。这属于哪方面？',
      answer: 'chemical',
      correctExplain: '完全弄懂了！无色溶解的硝酸盐、磷酸盐通过显色反应定量，是标准的【化学角度】检测。',
      wrongExplain: {
        physical: '水原本清澈无色，滴加化学试剂发生显色反应来测溶解盐浓度，属于【化学角度】而非普通肉眼看水色。',
        biological: '硝酸盐和磷酸盐是诱发藻类疯长的“化学肥料”，测肥料分子本身属于【化学角度】。'
      }
    },
    {
      id: 'rem-chem-2',
      badge: '化学强化例题',
      stem: '用试纸测出某景观池水 pH = 8.7（偏碱性），同时检出水中含有微量游离余氯（消毒剂成分）。',
      answer: 'chemical',
      correctExplain: '漂亮！酸碱度（氢离子浓度）与余氯分子残留都是核心的【化学角度】指标。',
      wrongExplain: {
        physical: '酸碱度 pH 和余氯分子不是物理温度或浑浊度，而是水溶液的【化学性质】。',
        biological: '余氯虽然会杀死生物，但“测余氯分子和 pH 值本身”测的是化学物质，属于【化学角度】。'
      }
    }
  ],
  biological: [
    {
      id: 'rem-bio-1',
      badge: '生物强化例题',
      stem: '对比连桥下潮湿石面刮取物与行政楼前开阔水样中，附着丝状水绵与舟形硅藻的分布差异。',
      answer: 'biological',
      correctExplain: '非常准！水绵和硅藻都是活的水生藻类，比较它们的栖息分布属于【生物角度】。',
      wrongExplain: {
        physical: '虽然提到了桥下石面和开阔水面，但核心检测指标是“水绵与硅藻的分布”，调查活物属于【生物角度】。',
        chemical: '这里直接观察的是真核藻类生物本身，而非测水里的化学离子，属于【生物角度】。'
      }
    },
    {
      id: 'rem-bio-2',
      badge: '生物强化例题',
      stem: '将水样滴在培养基上恒温培养 24 小时，统计每毫升水样长出的大肠杆菌与腐生细菌菌落数。',
      answer: 'biological',
      correctExplain: '过关！细菌虽然肉眼看不见单只，但它们是活的原核微生物，统计细菌菌落数属于【生物角度】！',
      wrongExplain: {
        chemical: '最易混题之一！很多同学以为进实验室培养测菌落是化学——其实大肠杆菌是活的微生物，测细菌数量属于【生物角度】！',
        physical: '培养细菌菌落检验的是微生物数量，属于【生物角度】。'
      }
    }
  ]
};

// Part 3: Ultra-concise 8 Pond Microorganisms Cards
// Only crisp bullet points shown up front; deep mechanism & pitfall guide expand ONLY when clicked!
export const CONCISE_MICROBES = [
  {
    id: 'paramecium',
    name: '草履虫',
    latin: 'Paramecium',
    tagline: '鞋底快游的“食菌小潜艇”',
    photo: './media/microbes/paramecium.webp',
    motionBadge: '⚡ 螺旋高速穿梭',
    habitatTags: ['缓流岸边', '腐叶碎屑区', '细菌较丰富'],
    likelyWhere: '最易出现在：缓流转弯内侧、落叶腐殖质或泥沙碎屑边缘的表层水',
    annotations: [
      {x: 36, y: 24, tx: 16, ty: 14, label: '钝圆鞋底前端'},
      {x: 42, y: 58, tx: 68, ty: 52, label: '周身划水纤毛'},
      {x: 35, y: 67, tx: 18, ty: 84, label: '口沟与食物泡'}
    ],
    features: [
      '倒置鞋底形，全身密布细纤毛',
      '半透明灰褐色（体内无叶绿体）',
      '在视野里快速旋转穿梭游动'
    ],
    inspirations: [
      '零星几只：天然水体常见正常居民',
      '高密度扎堆：提示水中有机残渣与细菌偏多'
    ],
    whyDeep: '草履虫没有叶绿体，不能晒太阳自养，专门靠吞食水里的腐生细菌和有机碎屑生活。只有水里腐烂落叶或有机污物养出大量“细菌自助餐”时，它才会成群繁殖；同时它吃掉细菌也在帮水体自净。',
    pitfallTip: '游得极快，常在镜头里一闪而过！制片时可放几根极细的脱脂棉纤维给它“减速”，并稍微调暗光圈才能看清周身纤毛。看到一两只绝不代表水脏！'
  },
  {
    id: 'euglena',
    name: '眼虫',
    latin: 'Euglena',
    tagline: '自带红眼点的“双面营养高手”',
    photo: './media/microbes/euglena.webp',
    motionBadge: '🧭 追光游动 + 伸缩变形',
    habitatTags: ['向阳浅水', '缓流静水', '养分偏高处'],
    likelyWhere: '最易出现在：阳光充足、水流平缓且溶解有机养分较多的浅水表层',
    annotations: [
      {x: 54, y: 12, tx: 76, ty: 14, label: '前端红色感光眼点'},
      {x: 50, y: 40, tx: 20, ty: 38, label: '亮绿色叶绿体'},
      {x: 42, y: 78, tx: 70, ty: 82, label: '可伸缩柔性表膜'}
    ],
    features: [
      '鲜绿色梭形（两头尖的纺锤体）',
      '前端有一颗醒目的红色“眼点”',
      '会自由游动，身体还能伸缩变形'
    ],
    inspirations: [
      '少量出现：光照静水常见生物',
      '大量爆发泛绿膜：水体溶解有机物与氮磷偏高'
    ],
    whyDeep: '眼虫拥有“兼性营养”绝活：有阳光时用红眼点追光、靠叶绿体做光合作用；缺光或水里溶解有机营养丰富时，又能直接通过表膜吸收水中现成的有机物存活，因此在肥分偏高的静水中极具优势。',
    pitfallTip: '遇到绿色小梭子别急着叫绿藻！先看它会不会主动游动和伸缩变形，再换高倍镜找前端那颗“小红点（眼点）”——找到红眼点就锁死眼虫了。'
  },
  {
    id: 'diatom',
    name: '硅藻',
    latin: 'Bacillariophyta',
    tagline: '住透明玻璃房的“黄金产氧员”',
    photo: './media/microbes/diatom.webp',
    motionBadge: '🛶 静止或贴底慢滑',
    habitatTags: ['湿润石面', '透光流动水', '溶氧良好'],
    likelyWhere: '最易出现在：水下石头/台阶表面黄褐色滑腻薄层，以及透光良好的清澈河段',
    annotations: [
      {x: 34, y: 38, tx: 18, ty: 18, label: '对称舟形玻璃硅壳'},
      {x: 68, y: 26, tx: 78, ty: 16, label: '圆盘形硅藻'},
      {x: 44, y: 74, tx: 72, ty: 84, label: '带状排列群体硅藻'}
    ],
    features: [
      '高度对称的几何图形（小船/长尺/圆盘）',
      '呈金黄褐色或黄绿色',
      '多数静止不动，少数贴底极慢直线滑行'
    ],
    inspirations: [
      '多种几何硅藻共存：光照与溶氧良好、水质较健康',
      '是水生食物链最优质的天然产氧口粮'
    ],
    whyDeep: '硅藻用二氧化硅建造了带花纹的“玻璃细胞壁”，体内富含金黄褐色的岩藻黄素。它们光合产氧且无藻毒素，不同种硅藻对溶氧、pH 和磷浓度极挑剔，环境一变优势种立刻更替，是专业水质监测的黄金指标。',
    pitfallTip: '石头表面滑溜溜的黄褐色薄层里硅藻最多！注意：硅藻死后透明的“空玻璃壳”不会腐烂，观察时要看壳里还有没有黄褐色色素体才算活体。'
  },
  {
    id: 'green-algae',
    name: '绿藻',
    latin: 'Chlorophyta',
    tagline: '翠绿安静的“微型水下植物”',
    photo: './media/microbes/green-algae.webp',
    motionBadge: '☀️ 随水安静漂浮',
    habitatTags: ['阳光开阔区', '浅水台阶带', '表层透光水'],
    likelyWhere: '最易出现在：光照充足的开阔水面、循环浅水区或微泛绿的表层水中',
    annotations: [
      {x: 53, y: 42, tx: 76, ty: 22, label: '4细胞并排的栅藻群体'},
      {x: 35, y: 63, tx: 18, ty: 82, label: '清晰饱满的真核叶绿体'}
    ],
    features: [
      '纯粹的鲜绿色（含叶绿素 a、b）',
      '单颗小球，或 2/4/8 个细胞整齐并排（栅藻）',
      '绝大多数安静漂浮，不会像虫子一样乱游'
    ],
    inspirations: [
      '适量存在：透光好、正常光合产氧的健康底座',
      '密度极高染绿整杯水：氮磷营养盐过剩（富营养化）'
    ],
    whyDeep: '绿藻和陆地植物同源，生长直接由“阳光 + 氮磷营养盐”驱动。适量时它是勤劳的氧气制造机；一旦化肥或污水导致氮磷超标，它就会失控疯长，到了夜晚集体呼吸耗氧反而威胁鱼虾。',
    pitfallTip: '别把绿藻小团块误认成蓝藻！绿藻单个细胞较大、轮廓清晰，高倍镜下能看清细胞内部成型的叶绿体结构。'
  },
  {
    id: 'spirogyra',
    name: '水绵',
    latin: 'Spirogyra',
    tagline: '细胞里盘着“绿色旋转弹簧”',
    photo: './media/microbes/spirogyra.webp',
    motionBadge: '🌿 长丝静卧缓流区',
    habitatTags: ['阳光浅岸', '缓流石缝', '怕急流冲刷'],
    likelyWhere: '最易出现在：阳光充足、水流较缓的浅水台阶边缘或岸边石面（绿色滑腻长丝）',
    annotations: [
      {x: 52, y: 50, tx: 26, ty: 18, label: '螺旋丝带状叶绿体'},
      {x: 68, y: 40, tx: 76, ty: 16, label: '亮圆点状蛋白核'},
      {x: 34, y: 66, tx: 66, ty: 84, label: '竹节状透明细胞壁'}
    ],
    features: [
      '一节接一节的透明圆柱长丝（手感滑腻）',
      '细胞内盘旋着绿色弹簧彩带状的【螺旋叶绿体】',
      '彩带上镶嵌着亮晶晶的小圆点（蛋白核）'
    ],
    inspirations: [
      '常见于阳光足、水流缓、无强化学毒害的浅岸',
      '成片浮成厚青苔垫：静水营养盐积累、水交换慢'
    ],
    whyDeep: '水绵没有根系，急流会冲断长丝，故偏爱缓流浅水；它的螺旋叶绿体对重金属与强工业毒物敏感（受毒害会断裂解体）。阳光好时它旺盛产氧，小气泡裹在藻丝间就会把整团水绵托浮起来。',
    pitfallTip: '一秒区分“水绵”和“丝状蓝藻”的绝招：高倍镜下只要看到那条漂亮的绿色旋转弹簧彩带（螺旋叶绿体），就 100% 是真核的水绵！'
  },
  {
    id: 'vorticella',
    name: '钟虫',
    latin: 'Vorticella',
    tagline: '带弹簧柄的“生物自净小铃铛”',
    photo: './media/microbes/vorticella.webp',
    motionBadge: '🌀 口缘卷水 + 受惊弹簧瞬缩',
    habitatTags: ['缓流附着面', '水草/藻丝上', '桥下或岸边'],
    likelyWhere: '最易出现在：缓流区的水草表面、附着藻丝或碎屑边缘（有附着基质且溶氧尚好）',
    annotations: [
      {x: 33, y: 43, tx: 16, ty: 20, label: '倒钟形虫体与口缘纤毛'},
      {x: 39, y: 58, tx: 22, ty: 82, label: '可瞬间缩成螺旋的细柄'},
      {x: 58, y: 44, tx: 78, ty: 24, label: '附着的水草/藻丝基质'}
    ],
    features: [
      '造型像一口倒挂的小铜钟/小铃铛',
      '底部有一根细长透明柄锚在水草或碎屑上',
      '受震动时细柄会像弹簧一样瞬间缩成一团！'
    ],
    inspirations: [
      '水处理界公认的【生物自净明星指示员】',
      '活跃伸展：说明水中有细菌口粮且溶解氧尚好，正在积极自净'
    ],
    whyDeep: '钟虫把柄锚在植物或菌胶团上，靠口缘纤毛制造小漩涡，像微型吸尘器一样专门滤食水中游离的细菌（帮浑水变清！）；但它又怕严重缺氧和毒物——一旦水体黑臭缺氧，它就会停摆、断柄逃离或死亡。',
    pitfallTip: '只吸开阔清水很难见到它！一定要吸取水草表层、丝状藻或腐叶碎屑边缘，上镜后静置几秒等它放松伸直细柄，轻敲桌面就能看到震撼瞬缩。'
  },
  {
    id: 'rotifer',
    name: '轮虫',
    latin: 'Rotifera',
    tagline: '头顶双车轮的“多细胞小牧民”',
    photo: './media/microbes/rotifer.webp',
    motionBadge: '⚙️ 轮盘纤毛旋转 + 肚内咀嚼器跳动',
    habitatTags: ['溶氧充足', '水草/苔藓丛', '微藻丰富区'],
    likelyWhere: '最易出现在：溶解氧充足的水草、石面苔藓/藻丛周边及微藻口粮丰富的清洁水层',
    annotations: [
      {x: 34, y: 50, tx: 18, ty: 24, label: '头部旋转轮盘纤毛'},
      {x: 47, y: 50, tx: 50, ty: 18, label: '体内不停研磨的咀嚼器'},
      {x: 66, y: 48, tx: 78, ty: 78, label: '尾部分叉抓握趾'}
    ],
    features: [
      '个头比草履虫大得多（多细胞微型动物！）',
      '身体半透明，肚子里有不停开合的“咀嚼器”',
      '头顶纤毛摆动像双车轮，尾巴有分叉小趾能抓底'
    ],
    inspirations: [
      '活跃出现：提示水体溶解氧较充足、无急性毒物',
      '代表微观食物链完整健康（有微藻口粮，又能喂养鱼虾）'
    ],
    whyDeep: '轮虫不是单细胞生物，而是拥有上千个细胞、具备消化道与神经肌肉的多细胞动物！它在水下吃微藻和有机碎屑，代谢耗氧量高，在极度缺氧黑臭或农药重金属超标的水里难以存活。',
    pitfallTip: '看到轮虫肚子中央有个不停“咔哒咔哒”跳动的小器官，别误认成心脏——那是它专门用来磨碎硅藻和绿藻的小磨盘“咀嚼器”！'
  },
  {
    id: 'cyanobacteria',
    name: '蓝藻',
    latin: 'Cyanobacteria',
    tagline: '异常爆发需警惕的“原核水华霸主”',
    photo: './media/microbes/cyanobacteria.webp',
    motionBadge: '🫧 伪空泡上浮聚成胶质团',
    habitatTags: ['闷热静水湾', '氮磷富集区', '流动性差处'],
    likelyWhere: '最易出现在：水流停滞、氮磷营养盐偏高的静水死角或水面蓝绿色浮膜处',
    annotations: [
      {x: 48, y: 46, tx: 22, ty: 18, label: '细小原核细胞（无成形叶绿体）'},
      {x: 64, y: 66, tx: 74, ty: 82, label: '透明果冻状胶质包被'}
    ],
    features: [
      '蓝绿色或暗青绿色（非鲜翠绿）',
      '密密麻麻极细小沙粒状细胞挤在透明胶被里（或无节极细丝）',
      '细胞极小，完全看不到成型的叶绿体结构'
    ],
    inspirations: [
      '极少量零星存在：自然水体本底现象',
      '大量团块刷屏 / 水面绿油漆浮膜：严重富营养化与高温静水警报！'
    ],
    whyDeep: '蓝藻真实身份是古老的【原核生物（蓝细菌）】！它们靠“伪空泡”上浮霸占表层阳光遮死水草，高温高磷静水下疯长；部分种类（如铜绿微囊藻）还会释放藻毒素，且水华大批腐烂时会瞬间抽干水中溶解氧导致死鱼。',
    pitfallTip: '户外采样若遇到像泼了蓝绿油漆一样浓稠发臭的水华，切勿直接用手接触水样，使用采样器取水并在实验后认真洗手。'
  }
];
