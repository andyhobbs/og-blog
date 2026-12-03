// Демо-дані для першого запуску: 120 постів.
const topics = [
  'Docker',
  'Node.js',
  'PostgreSQL',
  'Kubernetes',
  'TypeScript',
  'React',
  'Redis',
  'Nginx',
  'GraphQL',
  'Linux',
  'Git',
  'WebSocket',
];
const patterns = [
  (t) => `Як ми перевели продакшн на ${t} і не пошкодували`,
  (t) => `${t}: 10 порад, які я хотів би знати раніше`,
  (t) => `Розбираємося з ${t} за вечір`,
  (t) => `Чому ${t} — не срібна куля`,
  (t) => `Оптимізація ${t}: від 2 секунд до 80 мілісекунд`,
  (t) => `Практичний гайд по ${t} для початківців`,
];
const excerpts = [
  'Ділюся досвідом міграції, граблями, на які ми наступили, і цифрами до та після.',
  'Короткий конспект найкорисніших практик з прикладами коду та поясненнями.',
  'Покроково налаштовуємо оточення, пишемо перший сервіс і деплоїмо його.',
  'Чесний погляд на сильні та слабкі сторони технології без маркетингу.',
  'Профілювання, кешування та кілька неочевидних трюків, що дали найбільший приріст.',
];
const authors = ['Олена Коваль', 'Андрій Шевчук', 'Марія Бондар', 'Тарас Мельник', 'Ірина Ткач'];

export function seedPosts() {
  const posts = [];
  const start = Date.UTC(2026, 0, 5);
  for (let id = 1; id <= 120; id++) {
    const topic = topics[id % topics.length];
    const body = `${excerpts[id % excerpts.length]}\n\n`.repeat(4 + (id % 6));
    posts.push({
      id,
      title: patterns[(id * 7) % patterns.length](topic),
      excerpt: excerpts[id % excerpts.length],
      body,
      author: authors[(id * 3) % authors.length],
      tags: [topic, ['DevOps', 'Backend', 'Frontend', 'Туторіал'][id % 4]],
      comments: (id * 37) % 90,
      publishedAt: new Date(start + id * 2 * 86400e3).toISOString(),
      updatedAt: new Date(start + id * 2 * 86400e3).toISOString(),
    });
  }
  return posts;
}
