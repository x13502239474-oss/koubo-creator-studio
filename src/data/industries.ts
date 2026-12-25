export interface IndustryInfo {
  id: string;
  name: string;
  group: string;
  defaultAudience: string;
  sampleProduct: string;
}

export const INDUSTRIES: IndustryInfo[] = [
  { id: 'doors-windows', name: '门窗定制', group: '家装建材', defaultAudience: '正在装修的新房及旧改业主', sampleProduct: '断桥铝系统窗' },
  { id: 'whole-house', name: '全屋定制', group: '家装建材', defaultAudience: '改善型装修与精装房业主', sampleProduct: 'ENF级环保全屋柜体' },
  { id: 'building-materials', name: '家居建材', group: '家装建材', defaultAudience: '自装业主与装修项目经理', sampleProduct: '一线主材辅料' },
  { id: 'interior-design', name: '装修设计', group: '家装建材', defaultAudience: '准备装修的刚需与改善业主', sampleProduct: '全案空间设计服务' },
  { id: 'furniture', name: '家具', group: '家装建材', defaultAudience: '软装搭配阶段家庭业主', sampleProduct: '实木及功能沙发家具' },
  { id: 'lighting', name: '灯具', group: '家装建材', defaultAudience: '注重居家氛围的装修业主', sampleProduct: '无主灯全屋照明方案' },
  { id: 'bathroom', name: '卫浴', group: '家装建材', defaultAudience: '厨卫翻新与新房业主', sampleProduct: '智能马桶与恒温花洒' },
  { id: 'flooring', name: '地板', group: '家装建材', defaultAudience: '铺装阶段的家庭装修业主', sampleProduct: '三层实木复合地板' },
  { id: 'real-estate', name: '房地产', group: '房产汽车', defaultAudience: '刚需购房者与置换家庭', sampleProduct: '次新改善住宅' },
  { id: 'auto-sales', name: '汽车销售', group: '房产汽车', defaultAudience: '计划购车或置换的家庭用户', sampleProduct: '新能源混动SUV' },
  { id: 'auto-repair', name: '汽车维修', group: '房产汽车', defaultAudience: '注重安全养车的私家车主', sampleProduct: '透明化保养与底盘检修' },
  { id: 'catering', name: '餐饮', group: '消费生活', defaultAudience: '同城爱吃会吃的年轻与家庭客群', sampleProduct: '现炒招牌菜与特色套餐' },
  { id: 'food-retail', name: '食品零售', group: '消费生活', defaultAudience: '注重配料表与口感的家庭消费者', sampleProduct: '原切零添加休闲食品' },
  { id: 'tea', name: '茶叶', group: '消费生活', defaultAudience: '日常品饮及商务送礼人群', sampleProduct: '核心产区古树茶与岩茶' },
  { id: 'apparel', name: '服装', group: '消费生活', defaultAudience: '注重版型与面料质感的穿搭人群', sampleProduct: '高支棉通勤衬衫与外套' },
  { id: 'beauty-skincare', name: '美妆护肤', group: '美业健康', defaultAudience: '有针对性护肤需求的25-40岁用户', sampleProduct: '修护型精华与温和洁面' },
  { id: 'hair-salon', name: '美发美容', group: '美业健康', defaultAudience: '同城关注形象管理与头皮养护人群', sampleProduct: '量身剪裁与轻护理项目' },
  { id: 'fitness', name: '健身', group: '美业健康', defaultAudience: '久坐上班族与减脂塑形人群', sampleProduct: '1对1科学减脂私教课' },
  { id: 'education', name: '教育培训', group: '教育文旅', defaultAudience: '学生家长与职业技能提升学员', sampleProduct: '实战型小班辅导课程' },
  { id: 'travel-homestay', name: '旅游民宿', group: '教育文旅', defaultAudience: '周末短途度假与亲子出游家庭', sampleProduct: '山景设计感精品民宿' },
  { id: 'wedding-photo', name: '婚庆摄影', group: '教育文旅', defaultAudience: '备婚新人与家庭纪念拍摄客户', sampleProduct: '纪实感婚纱跟拍套餐' },
  { id: 'digital-tech', name: '数码产品', group: '数码消费', defaultAudience: '效率工具与数码配件爱好者', sampleProduct: '便携生产力外设与充电设备' },
  { id: 'manufacturing', name: '工厂制造', group: '制造外贸', defaultAudience: '品牌方、工程采购与渠道经销商', sampleProduct: '源头工厂OEM/ODM定制' },
  { id: 'foreign-trade', name: '外贸出口', group: '制造外贸', defaultAudience: '海外批发商、工程商与品牌买手', sampleProduct: '出口级标准定制生产供应链' },
  { id: 'cross-border', name: '跨境电商', group: '制造外贸', defaultAudience: '独立站及亚马逊卖家与海外消费者', sampleProduct: '高复购差异化出海单品' },
  { id: 'enterprise-services', name: '企业服务', group: '商业服务', defaultAudience: '中小企业老板与财务行政负责人', sampleProduct: '财税合规与数字化落地服务' },
  { id: 'business-management', name: '企业管理', group: '商业服务', defaultAudience: '创业者、团队负责人与中高层管理者', sampleProduct: '组织提效与绩效落地方案' },
  { id: 'knowledge-paid', name: '知识付费', group: '知识职场', defaultAudience: '渴望副业或专业成长的职场人', sampleProduct: '体系化实战训练营' },
  { id: 'personal-growth', name: '个人成长', group: '知识职场', defaultAudience: '关注精力管理与认知升级的年轻人', sampleProduct: '习惯养成与时间管理方法论' },
  { id: 'workplace-office', name: '职场办公', group: '知识职场', defaultAudience: '一线白领、运营与项目负责人', sampleProduct: '高效汇报与办公自动化模板' },
  { id: 'local-life', name: '本地生活', group: '消费生活', defaultAudience: '同城3-5公里周边常住居民', sampleProduct: '高性价比到店体验服务' },
  { id: 'second-hand', name: '二手交易', group: '数码消费', defaultAudience: '追求高性价比与保值率的实用买家', sampleProduct: '验机质保精品二手数码/名品' },
  { id: 'agriculture', name: '农产品', group: '消费生活', defaultAudience: '注重原产地直发新鲜度的家庭用户', sampleProduct: '果园现摘现发时令农产' },
  { id: 'logistics', name: '物流运输', group: '制造外贸', defaultAudience: '电商卖家、外贸工厂与大宗货主', sampleProduct: '时效稳定的专线货运与海外仓' },
  { id: 'industrial-equipment', name: '工业设备', group: '制造外贸', defaultAudience: '制造企业生产厂长与设备采购', sampleProduct: '高稳定数控自动化产线设备' },
  { id: 'software-ai', name: '软件与 AI 工具', group: '数码消费', defaultAudience: '自媒体创作者、企业团队与效率控', sampleProduct: 'AI工作流与提效软件方案' },
];

export const INDUSTRY_NAMES: string[] = INDUSTRIES.map((i) => i.name);

export function getIndustryInfo(name: string): IndustryInfo {
  return (
    INDUSTRIES.find((i) => i.name === name) ?? {
      id: 'general',
      name: name || '通用行业',
      group: '通用',
      defaultAudience: '目标潜在客户',
      sampleProduct: '核心产品或服务',
    }
  );
}
