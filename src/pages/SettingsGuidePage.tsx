import { SettingsHeader } from './SettingsPage';
import sharedStyles from './SettingsPage.module.css';
import styles from './SettingsGuidePage.module.css';

interface GuideSection {
  id: string;
  title: string;
  items: readonly string[];
}

const GUIDE_SECTIONS: readonly GuideSection[] = [
  {
    id: 'guide-entry',
    title: '录入题目',
    items: [
      '点底部「录入」，桌面版可以点顶栏的「录入」。',
      '先选题型，选择题或填空题都可以。',
      '选择题写 2–8 个选项，点选项左侧的字母标记正确答案。多选题先打开「多选」，再标记多个答案。',
      '填空题每个空可写多行答案，每行一种写法。严格判定和忽略大小写可以在录入时单独开关。',
      '「学科」和「解析」可以留空。保存后在题库里就能看到这道题。',
    ],
  },
  {
    id: 'guide-practice',
    title: '练习与题库',
    items: [
      '在题库页按只看错题、学科或星数筛选。筛选只决定这一轮从哪些题里抽，不会改动题目。',
      '点「开始练习」。有未完成的一轮时可以点「继续练习」接着做，点「重新开一轮」会重新抽题。',
      '单选题点选即判。多选题和填空题填好后点「提交答案」。',
      '答错会加星并排回队列，错得越多越早有机会再出现，这道题的本轮掌握进度清零，看完解析点「下一题」。答对按作答用时积累掌握点，历史错得越多需要的点越多。达到目标后按钮变成「下一题」，这道题本轮移出，下一轮还会出现。没达到时可选「保留在错题集」或「划去这题」，划去后 5 秒内可以撤销。',
      '点「结束本轮」可以提前结算，一轮最多 50 题。作答用时只算页面在前台的时间，切到后台、离开或退出会暂停，回来接着计时。本轮掌握进度会保留，中途离开后还能继续这一轮。',
      '题库页可以勾选题目，也可以用「全选」和「清除」。列表里可以直接划去或恢复题目，已划去的题不会进入练习。',
      '「设置 → 功能 → 学科管理」可以新建父级分类，把学科归到分类里。分类只影响筛选器里的显示，不改题目原本的学科。',
    ],
  },
  {
    id: 'guide-backup',
    title: '备份与迁移',
    items: [
      '「设置 → 功能 → 数据 → 备份与恢复」可以导出整库备份。JSON 是唯一能恢复的格式。CSV 用来查看和打印，不能导入。',
      '导入 JSON 会用备份整表替换当前数据，导入前会自动下载一份当前备份。',
      '题目互传在「设置 → 功能」里。先在题库勾选题目，再点「导出勾选题」。另一台设备点「接收题目包」选择文件。它按题目 id 去重，只合并题目内容，不带星数、错题次数和作答历史。',
      '清理浏览器数据或卸载 App 会清空本机题库。换设备、换浏览器之前，先导出一份 JSON。',
    ],
  },
  {
    id: 'guide-appearance',
    title: '外观与字号',
    items: [
      '「设置 → 外观 → 外观」可以改明暗、配色和界面风格。明暗可选浅色、深色或跟随系统，配色有六种，界面风格目前只有纸笺。',
      '同一张卡片里的「字号」有「小」「标准」「大」三档，点击后立即生效，所有页面的文字会一起缩放。',
    ],
  },
  {
    id: 'guide-update',
    title: '检查更新',
    items: [
      '「设置 → 帮助与关于 → 关于」可以手动检查更新，也可以开关自动检查更新。自动检查默认开启，每天最多检查一次。',
      'Android 和 Windows 版可以在更新页直接下载、校验并安装。下载会优先使用镜像加速，失败时自动回退 GitHub。网页版会打开 GitHub 发布页。本地题库不会受更新影响。',
      '想了解作者或开源组件，可以在关于页查看作者主页和开源许可。',
    ],
  },
];

/**
 * 使用指南（D47）：内容随功能更新。
 * 新增或改动功能时同步本页，文案保持简洁，并按项目约定调用去 AI 味 skill 检查。
 */
export function SettingsGuidePage() {
  return (
    <div className={sharedStyles.wrap}>
      <SettingsHeader title="使用指南" backTo="/settings" />
      <article className={styles.guide} aria-label="使用指南">
        <p className={styles.lead}>
          错笺把错题保存在这台设备上，按「答错先重来，答对攒掌握」安排练习。数据只在本机，检查更新和下载更新时才会联网。
        </p>
        <p className={styles.lead}>
          设置页分为「外观」「功能」「帮助与关于」三组，下面按常用操作说明。
        </p>
        {GUIDE_SECTIONS.map((section) => (
          <section
            key={section.id}
            className={styles.section}
            aria-labelledby={`${section.id}-title`}
          >
            <h2 id={`${section.id}-title`} className={styles.heading}>
              {section.title}
            </h2>
            <ul className={styles.list}>
              {section.items.map((item) => (
                <li key={item} className={styles.item}>
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className={styles.footNote}>本指南会随新功能更新。</p>
      </article>
    </div>
  );
}
