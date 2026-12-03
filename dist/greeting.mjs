const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
const greetings = [
  '老師，辛苦了。夜深了，早點休息。',
  '老師，早安！祝今天上課順利。',
  '老師，午安！今天也辛苦了。',
  '老師，晚安！備課辛苦了。'
];

export function greetingAt(date) {
  const hour = date.getHours();
  const index = hour < 5 ? 0 : hour < 11 ? 1 : hour < 17 ? 2 : 3;
  return {
    date: `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日・星期${weekdays[date.getDay()]}`,
    message: greetings[index]
  };
}
