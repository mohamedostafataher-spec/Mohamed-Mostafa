import React from 'react';
import { Link, useParams } from 'react-router-dom';
import SEO from './SEO';

type Block = { h?: string; p?: string; ul?: string[]; link?: { to: string; text: string } };
interface Source { label: string; url: string }
interface Post {
  slug: string; title: string; desc: string; blocks: Block[];
  date: string; updated?: string; author: string;
  answer: string; sources?: Source[];
}

// Publication dates follow the date the articles first appeared on the store (2026-12-15,
// the sitemap lastmod for every blog URL). Update them if a post predates that.
const DEFAULT_DATE = '2026-12-15';
const DEFAULT_AUTHOR = 'فريق سولته';
const SITE = 'https://sulta.vercel.app';

const POSTS: Post[] = [
  {
    slug: 'one-size-pajama-45-80-kg-guide',
    date: DEFAULT_DATE, updated: '2026-12-19', author: DEFAULT_AUTHOR,
    answer: 'كل بيجامات سولته مقاس واحد يناسب من 45 إلى 80 كجم، فما تحتاجين تختارين مقاس.',
    sources: [{ label: 'دليل المقاسات', url: '/size-guide' }, { label: 'الاستبدال والاسترجاع', url: '/returns' }],
    title: 'كيف تعرفين إن بيجامة سولته وان سايز تناسبك؟',
    desc: 'بيجامات سولته بمقاس واحد (وان سايز) يناسب من 45 إلى 80 كيلو. تعرفي كيف تختارين وتتأكدين قبل الطلب.',
    blocks: [
      { p: 'كل بيجامات سولته بمقاس واحد (وان سايز)، وهو يناسب الوزن من 45 إلى 80 كيلو. يعني ما تحتاجين تحتارين بين S وM وL.' },
      { h: 'قبل ما تطلبين', p: 'إذا وزنك بين 45 و80 كيلو، المقاس يناسبك. وإذا كنتِ قريبة من أحد الطرفين وعندك سؤال عن الطول أو القصّة، راسلينا على واتساب قبل الطلب ونرد عليك.' },
      { h: 'ولو ما ناسبك المقاس؟', p: 'عندك استبدال واسترجاع خلال 14 يوم من استلام الطلب، بشرط تكون القطعة بحالتها الأصلية.' },
      { link: { to: '/size-guide', text: 'شوفي دليل المقاسات الكامل' } }
    ]
  },
  {
    slug: 'how-to-wash-crinkle-cotton-pajamas',
    date: DEFAULT_DATE, updated: '2026-12-19', author: DEFAULT_AUTHOR,
    answer: 'قطن الكوريشة يُغسل بماء بارد على دورة لطيفة ويُجفف في الظل حتى يحافظ على تجعّده.',
    sources: [{ label: 'الشحن والتوصيل', url: '/shipping' }, { label: 'تصفحي المتجر', url: '/store' }],
    title: 'طريقة غسيل بيجامة قطن كوريشة',
    desc: 'تعليمات الغسيل اللطيف لبيجامات القطن الكوريشة من سولته عشان تحافظين على نعومتها وألوانها.',
    blocks: [
      { p: 'بيجامات سولته من قطن كوريشة ناعم. عشان تبقى ناعمة ومرتبة مع الغسيل، اتبعي هالخطوات البسيطة.' },
      { h: 'الغسيل', ul: ['غسيل لطيف بماء بارد، وهذي تعليمات الغسيل المكتوبة في صفحة المنتج.', 'افصلي القطع الفاتحة (الأبيض العاجي والوردي) عن الألوان الغامقة والحمراء.', 'لا تتركينها مبللة لفترة طويلة داخل الغسالة أو السلة.'] },
      { h: 'نصيحة', p: 'اقرئي تعليمات العناية في صفحة كل منتج قبل الغسيل، لأن التعليمات الخاصة بالقطعة هي الأساس.' },
      { link: { to: '/store', text: 'تصفحي بيجامات سولته' } }
    ]
  },
  {
    slug: 'order-shipping-returns-sulta-saudi',
    date: DEFAULT_DATE, updated: '2026-12-19', author: DEFAULT_AUTHOR,
    answer: 'الطلب من سولته يتم باختيار القطعة ثم الدفع عند الاستلام أو بالتحويل البنكي، والتوصيل داخل السعودية من 2 إلى 4 أيام عمل.',
    sources: [{ label: 'الشحن والتوصيل', url: '/shipping' }, { label: 'الاستبدال والاسترجاع', url: '/returns' }],
    title: 'كيف تطلبين من سولته: الشحن والدفع والاسترجاع',
    desc: 'كل ما تحتاجين تعرفينه قبل الطلب من سولته: الشحن داخل السعودية، طرق الدفع، الاسترجاع والاستبدال.',
    blocks: [
      { p: 'هنا ملخص واضح لخطوات الطلب من سولته داخل السعودية.' },
      { h: 'الشحن', ul: ['نوصّل لجميع مدن المملكة، والتوصيل من 2 إلى 4 أيام عمل.', 'الشحن 40 ر.س، ومجاني للطلبات فوق 299 ر.س.'] },
      { h: 'الدفع', p: 'الدفع عند الاستلام أو بالتحويل البنكي.' },
      { h: 'الاستبدال والاسترجاع', ul: ['استبدال واسترجاع خلال 14 يوم من استلام الطلب، والقطعة بحالتها الأصلية.', 'إذا وصلتك القطعة فيها ضرر، بلغينا خلال 48 ساعة.'] },
      { link: { to: '/shipping', text: 'تفاصيل الشحن' } }
    ]
  },
  {
    slug: 'how-to-track-your-sulta-order',
    date: DEFAULT_DATE, updated: '2026-12-19', author: DEFAULT_AUTHOR,
    answer: 'تتبعين طلبك برقم الطلب من صفحة تتبع الطلب، أو بمراسلة خدمة العملاء على واتساب.',
    sources: [{ label: 'تتبع الطلب', url: '/track-order' }, { label: 'تواصلي معنا', url: '/contact' }],
    title: 'كيف تتبعين طلبك من سولته؟',
    desc: 'خطوات تتبع طلبك من سولته، ومتى توصل الشحنة، وكيف تتواصلين معنا إذا احتجتِ مساعدة.',
    blocks: [
      { p: 'بعد إرسال الطلب ادخلي صفحة تتبع الطلب واكتبي رقم الطلب لمعرفة حالته.' },
      { h: 'متى توصل الشحنة؟', p: 'التوصيل خلال 2 إلى 4 أيام عمل لجميع مدن المملكة.' },
      { h: 'تحتاجين مساعدة؟', p: 'راسلينا على واتساب 0552823677 ومعك رقم الطلب.' },
      { link: { to: '/track-order', text: 'تتبعي طلبك' } }
    ]
  },
  {
    slug: 'how-to-order-from-sulta-cash-on-delivery',
    date: DEFAULT_DATE, updated: '2026-12-19', author: DEFAULT_AUTHOR,
    answer: 'الدفع عند الاستلام متاح داخل السعودية: تدفعين للمندوب نقدًا عند وصول الشحنة.',
    sources: [{ label: 'الشحن والتوصيل', url: '/shipping' }, { label: 'الأسئلة الشائعة', url: '/faq' }],
    title: 'كيف تطلبين من سولته بالدفع عند الاستلام؟',
    desc: 'خطوات الطلب من سولته: اختاري القطعة، اكتبي بياناتك، وادفعي عند الاستلام أو بتحويل بنكي. التوصيل خلال 2 إلى 4 أيام عمل.',
    blocks: [
      { p: 'الطلب من سولته بسيط ولا يحتاج حساب بنكي إلكتروني. تقدرين تدفعين عند الاستلام أو بتحويل بنكي.' },
      { h: 'خطوات الطلب', ul: ['اختاري البيجامة واللون وأضيفيها للسلة.', 'اكتبي الاسم ورقم الجوال والمدينة والعنوان.', 'اختاري الدفع عند الاستلام أو التحويل البنكي.', 'احتفظي برقم الطلب لتتبع الشحنة.'] },
      { h: 'الشحن والتوصيل', p: 'التوصيل خلال 2 إلى 4 أيام عمل. الشحن 40 ر.س، ومجاني للطلبات فوق 299 ر.س.' },
      { h: 'الاستبدال والاسترجاع', p: 'عندك 14 يوم للاستبدال والاسترجاع، وإذا وصلت القطعة تالفة أبلغينا خلال 48 ساعة.' },
      { link: { to: '/shipping', text: 'تفاصيل الشحن والتوصيل' } }
    ]
  },
  {
    slug: 'pajama-gift-for-her-guide',
    date: DEFAULT_DATE, updated: '2026-12-19', author: DEFAULT_AUTHOR,
    answer: 'أفضل هدية بيجامة هي القطعة القطنية بمقاس واحد مع إمكانية الاستبدال، لأن المقاس لا يكون عائقًا.',
    sources: [{ label: 'تصفحي المتجر', url: '/store' }, { label: 'الاستبدال والاسترجاع', url: '/returns' }],
    title: 'كيف تختارين بيجامة هدية لها؟',
    desc: 'نصائح بسيطة لاختيار بيجامة هدية من سولته: المقاس، اللون، وكيف تطلبينها وتوصل لعنوان المستلمة.',
    blocks: [
      { p: 'البيجامة هدية عملية ومريحة. وبما إن بيجامات سولته بمقاس واحد يناسب من 45 إلى 80 كيلو، ما تحتارين في المقاس.' },
      { h: 'اختاري اللون', p: 'اختاري من الألوان المتوفرة في صفحة كل منتج، وشوفي الصور قبل الطلب. إذا ما تعرفين ذوقها، الألوان الهادئة خيار سهل.' },
      { h: 'كيف تطلبينها', ul: ['أضيفي القطعة للسلة.', 'في الطلب اكتبي اسم وعنوان ورقم المستلمة.', 'الدفع عند الاستلام أو بالتحويل البنكي.', 'التوصيل خلال 2 إلى 4 أيام عمل، والشحن 40 ر.س ومجاني فوق 299 ر.س.'] },
      { h: 'لو ما ناسبتها', p: 'عندها استبدال واسترجاع خلال 14 يوم من الاستلام، والقطعة بحالتها الأصلية.' },
      { link: { to: '/gift', text: 'صفحة الهدايا' } }
    ]
  },
  {
    slug: 'ultimate-womens-sleepwear-cotton-guide',
    date: DEFAULT_DATE, updated: '2026-12-19', author: DEFAULT_AUTHOR,
    answer: 'للنوم في السعودية، القطن الطبيعي والقطن الكوريشة أفضل من الألياف الصناعية لأنهما يتنفسان ويمتصان العرق.',
    sources: [{ label: 'دليل المقاسات', url: '/size-guide' }, { label: 'تصفحي المتشكيلة', url: '/store' }],
    title: 'دليل بيجامات النوم النسائية: القطن الطبيعي والقطن الكوريشة',
    desc: 'دليل لاختيار بيجامات القطن والقطن الكوريشة ومقاس وان سايز 45-80 كجم من سولته.',
    blocks: [
      { p: 'تعتبر ملابس النوم والبيجامات النسائية ركيزة أساسية في الراحة والاسترخاء داخل المنزل. في هذا الدليل نتكلم عن قطن الكوريشة ومقاس سولته.' },
      { h: 'ما هو قطن الكوريشة؟', p: 'نسيج الكوريشة فيه تموجات خفيفة تبعد القماش عن الالتصاق المباشر بالبشرة، ولا يحتاج كي مستمر.' },
      { h: 'المقاس الموحد من 45 إلى 80 كجم', p: 'صُممت بيجامات سولته بقصّة انسيابية تلائم الأوزان من 45 إلى 80 كجم.' },
      { link: { to: '/store', text: 'تصفحي تشكيلة سولته' } }
    ]
  },
  {
    slug: 'cotton-pajama-saudi-heat-guide',
    title: 'بيجامة القطن في حر السعودية: كيف تختارين الخامة والقصّة',
    desc: 'دليل عملي لاختيار بيجامة قطنية تناسب جو السعودية: الفرق بين القطن العادي والكوريشة، وليه القصّة الواسعة أهم من المقاس، وكيف تغسلينها في الصيف.',
    date: '2026-12-19',
    author: DEFAULT_AUTHOR,
    answer: 'للنوم في جو السعودية الحار، الأنسب بيجامة قطنية خفيفة بقصّة واسعة: القطن يمتص العرق ويسمح للهواء بالمرور، والقصّة الفضفاضة تعمل أبرد من الضيقة حتى لو كانت من نفس القماش.',
    sources: [
      { label: 'دليل المقاسات', url: '/size-guide' },
      { label: 'تصفحي المتجر', url: '/store' },
      { label: 'الاستبدال والاسترجاع', url: '/returns' }
    ],
    blocks: [
      { p: 'الحرارة في السعودية مش رقم واحد: الرياض جافة وجدة رطبة، والفرق بينهما يغيّر إحساسك بالقماش نفسه. اللي يريحك في الرياض قد يكون تقيلًا في جدة. المقال ده يشرح إزاي تختارين البيجامة على أساس الجو والخامة والقصّة، مش على أساس الصور بس.' },
      { h: 'ليه القطن قبل أي خامة تانية؟', p: 'القطن يمتص العرق ويسمح للهواء يعدّي من خلال النسيج، فالجسم يبرد بالتبخير بدل ما يتحبس العرق. الألياف الصناعية زي البوليستر أقل في الخاصيتين، ولذلك تحسّسين بدفء أو لزوجة أكتر في الليالي الحارة.' },
      { h: 'كوريشة ولا قطن عادي؟', p: 'قطن الكوريشة منسوج بطريقة تعمل تجعّدات صغيرة دائمة، وده اللي يخليه أخف على الجسم وأكثر تهوية، ومش محتاج مكواة. القطن العادي أنعم وأكثر استواءً في الملمس. الاختيار بينهما حسب إحساسك: الكوريشة للنوم في الحر، والقطن العادي لو بتحبين الملمس الأملس.' },
      { h: 'القصّة أهم من المقاس', p: 'بيجامة ضيقة من قطن مش هتكون أبرد من بيجامة واسعة من نفس القماش. الاتساع يسمح بطبقة هواء بين الجسم والقماش، وده اللي يعمل الفرق في الليالي الحارة. كل بيجامات سولته بمقاس واحد يناسب من 45 إلى 80 كجم، والقصّة فيها مساحة كافية للحركة والنوم.' },
      { h: 'الألوان والطبقات', p: 'الألوان الفاتحة تعكس جزءًا من حرارة الشمس لو كنتِ في مكان مكشوف، ومهمة أكتر لو البيت بيوصله شمس مباشرة. في الليل الحرارة مش فارقة كتير بين الألوان، لكن الفاتح بيبان أنضف وأسهل في الغسيل المتكرر في الصيف.' },
      { h: 'الغسيل في الصيف', ul: [
        'اغسلي بماء بارد أو فاتر، مش ساخن، عشان القطن ما ينكمشش.',
        'استخدمي دورة لطيفة وكيس غسيل للقطع الرقيقة.',
        'جففي في الظل، والشمس المباشرة الطويلة تضعّف النسيج.',
        'بلاش كلور أو مبيّض على القطن الملوّن.'
      ] },
      { h: 'لو بتغيّرين البيجامة أكتر من مرة', p: 'في جدة والمناطق الرطبة، الجسم يعرق أكتر والقماش يبقى مبلول أطول. خلي عندك قطعتين على الأقل بدل قطعة واحدة، عشان كل واحدة تنشف تمامًا قبل ما تلبسيها تاني.' },
      { h: 'الخلاصة', p: 'اختاري قطنًا، وخفيفًا، وواسعًا، بلون فاتح لو البيت مشع. ولو محتارة بين قطعتين، القصّة الأوسع هي اللي هتريحك أكتر في الحر.' },
      { link: { to: '/store', text: 'تصفحي تشكيلة البيجامات القطنية' } }
    ]
  }
];

export default function StaticBlog() {
  const { slug } = useParams<{ slug?: string }>();
  const post = slug ? POSTS.find(p => p.slug === slug) : undefined;

  if (slug && !post) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center" dir="rtl">
        <p className="mb-4">المقال غير موجود.</p>
        <Link to="/blog" className="text-[#A44C5C] font-bold">كل المقالات</Link>
      </div>
    );
  }

  if (post) {
    return (
      <article className="max-w-3xl mx-auto px-6 py-12" dir="rtl">
        <SEO title={post.title} description={post.desc} path={`/blog/${post.slug}`} type="article" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: post.title,
            description: post.desc,
            inLanguage: 'ar',
            datePublished: post.date,
            dateModified: post.updated || post.date,
            author: { '@type': 'Organization', name: post.author, url: SITE },
            publisher: {
              '@type': 'Organization',
              name: 'سولته',
              url: SITE,
              logo: { '@type': 'ImageObject', url: SITE + '/img/sulta_hero_banner_real.webp' }
            },
            mainEntityOfPage: { '@type': 'WebPage', '@id': SITE + '/blog/' + post.slug },
            image: SITE + '/img/sulta_hero_banner_real.webp'
          }) }}
        />
        <Link to="/blog" className="text-sm text-gray-500 hover:text-[#A44C5C]">← مجلة سولته</Link>
        <h1 className="text-3xl font-extrabold text-gray-900 mt-4 mb-6 leading-snug">{post.title}</h1>
        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mb-4">
          <span>{post.author}</span>
          <span>·</span>
          <time dateTime={post.date}>{post.date}</time>
          {post.updated && post.updated !== post.date && (
            <>
              <span>·</span>
              <span>آخر تحديث <time dateTime={post.updated}>{post.updated}</time></span>
            </>
          )}
        </div>
        <p className="text-lg font-bold text-gray-900 leading-relaxed border-r-4 border-[#A44C5C] pr-4 mb-6">{post.answer}</p>
        <div className="text-gray-700 leading-loose space-y-4">
          {post.blocks.map((b, i) => (
            <div key={i}>
              {b.h && <h2 className="text-2xl font-bold text-gray-900 mt-4 mb-2">{b.h}</h2>}
              {b.p && <p>{b.p}</p>}
              {b.ul && <ul className="list-disc pr-6 space-y-2">{b.ul.map((x, j) => <li key={j}>{x}</li>)}</ul>}
              {b.link && <Link to={b.link.to} className="text-[#A44C5C] font-bold">{b.link.text}</Link>}
            </div>
          ))}
        </div>
        {post.sources && post.sources.length > 0 && (
          <div className="mt-10 border-t border-gray-200 pt-5">
            <h2 className="text-sm font-bold text-gray-900 mb-2">المصادر</h2>
            <ul className="list-disc pr-6 text-sm text-gray-600 space-y-1">
              {post.sources.map((s, i) => (
                <li key={i}><Link to={s.url} className="text-[#A44C5C] hover:underline">{s.label}</Link></li>
              ))}
            </ul>
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-12" dir="rtl">
      <SEO title="مجلة سولته" description="مقالات قصيرة عن مقاس بيجامات سولته، العناية بالقطن الكوريشة، والشحن والاسترجاع." path="/blog" />
      <h1 className="text-3xl font-extrabold text-gray-900 mb-8 text-center">مجلة سولته</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {POSTS.map(p => (
          <Link key={p.slug} to={`/blog/${p.slug}`} className="block border border-gray-200 rounded-2xl p-5 bg-white hover:border-[#A44C5C] transition-colors">
            <h2 className="text-lg font-bold text-gray-900 mb-2">{p.title}</h2>
            <p className="text-xs text-gray-500 mb-1"><time dateTime={p.date}>{p.date}</time></p>
            <p className="text-sm text-gray-600 leading-relaxed mb-3">{p.desc}</p>
            <span className="text-[#A44C5C] font-bold text-sm">اقرئي المقال ←</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
