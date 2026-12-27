const home = 'https://picspin.github.io/';
const git = 'https://github.com/picspin/';
export const entries = [
 ['flow','Flow-Image','flow contrast openfoam cta hemodynamics iodine centargo 造影 血流 流体','A research sandbox connecting 0D bolus transport and synthetic OpenFOAM benchmarks. The public demo is synthetic and does not validate a clinical injection protocol.','连接 0D 造影剂输运与 OpenFOAM 合成算例的研究沙盒；公开演示不是临床注射方案验证。',home+'flow-image/'],
 ['lab','Spin Lab','spin quantum majorana bloch hilbert sphere wasM webgl double well 量子 自旋 布洛赫 双势阱','An interactive spin-½ Bloch sphere and spin-1 Majorana constellation, plus an independent toy double-well density viewer.','包括自旋 ½ Bloch 球、自旋 1 Majorana 星座，以及独立的双势阱电子云模型。',home+'#lab'],
 ['ct','CTPhysics','ct physics fan beam sinogram reconstruction ct物理 投影 重建 正弦图','An interactive teaching lab for CT projections, sinograms, and image reconstruction.','用交互实验理解 CT 投影、正弦图和图像重建。','https://ct-physics.xyz/'],
 ['mr','MRQLab','mri mr signal pulse experiment simulator 磁共振 信号 序列 仿真','An MRI sandbox for experiment design, sequence simulation, and signal analysis.','用于 MRI 实验设计、脉冲序列模拟与信号分析。',git+'MRQlab'],
 ['seg','BodyDonor','body donor segmentation mask provenance 分割 掩膜 溯源','A research workflow for correcting organ masks while keeping versions and provenance.','用于修订器官分割掩膜并保留版本和溯源的科研工作流。',git+'BodyDonor'],
 ['thermal','Thermostat','thermostat mr thermometry phase 测温 温度 相位','A research tool for phase-based MR thermometry.','基于相位的 MR 测温研究工具。',git+'Thermostat'],
 ['harness','philharmonie','philharmonie benchmark eval harness model llm 模型 评测','A harness for evaluating AI workflows on science and medicine tasks.','用于评测科学与医学任务中 AI 工作流的框架。',git+'philharmonie'],
 ['edit','edit-banana','banana editing illustration image 可编辑 图像 插画','An experimental editable AI image workflow.','可编辑的 AI 图像工作流实验。',git+'edit-banana'],
 ['hotel','Hilbert Hotel','hotel dashboard multiagent monitor control plane 控制台 自动化 多智能体','A live dashboard for multi-agent automation and output archives.','多智能体自动化控制台，可浏览任务输出和归档。','https://agent.hilbert-space.store/'],
 ['podcast','海拉鲁哨所','podcast audio rss 播客 收听','An evening market podcast with an episode archive and RSS.','晚间市场播客，支持节目归档和 RSS。','https://agent.hilbert-space.store/podcasts/'],
 ['science','AI for Science','science drug docking admet clinical evidence world model 药物 医学 证据 世界模型','Research interests: evidence-based testing of medical LLMs, verifying world-model predictions, and distinguishing the levels of validation for docking, molecular design and ADMET.','关注医学大模型的证据与失败模式、世界模型的预测验证，以及分子对接、分子设计和 ADMET 的验证层级。',home+'#science'],
 ['cv','Xiaolei Zhu','cv career resume hilbert phd education 技能 朱筱磊 学历 经历 简历','Xiaolei Zhu works across medical imaging physics and AI for science. For public career details, use the résumé site.','朱筱磊的工作涉及医学影像物理和 AI for Science。详细公开经历见简历。',home+'resume-web/'],
];
export function searchPortfolio(question, n=3){
 const q=String(question).toLowerCase();
 const named=entries.filter(e=>q.includes(e[1].toLowerCase()));
 if(named.length)return named.slice(0,n);
 return entries.map(e=>{
   const keys=new Set(e[2].toLowerCase().split(/\s+/));
   let rating=q.includes(e[1].toLowerCase())?4:0;
   for(const k of keys){
     if(!k)continue;
     if(/[\p{Script=Han}]/u.test(k)?q.includes(k):new RegExp('(?:^|[^a-z0-9])'+k+'(?:$|[^a-z0-9])').test(q))rating+=1;
   }
   return {entry:e,rating};
 }).filter(x=>x.rating>0).sort((a,b)=>b.rating-a.rating).slice(0,n).map(x=>x.entry);
}
