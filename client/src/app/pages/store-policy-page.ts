import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { Lang } from '../models/store';
import { StoreService } from '../services/store.service';

interface PolicySection {
  title: string;
  text: string;
}

interface PolicyCopy {
  title: string;
  introduction: string;
  approvalNotice: string;
  sections: PolicySection[];
}

const policies: Record<string, Record<Lang, PolicyCopy>> = {
  privacy: {
    ar: {
      title: 'سياسة الخصوصية',
      introduction: 'مسودة توضيحية قيد المراجعة، وليست بيانًا نهائيًا لممارسات المتجر.',
      approvalNotice: 'مسودة — يلزم اعتماد مالك المتجر ومراجعة قانونية قبل النشر أو الاعتماد عليها.',
      sections: [
        { title: 'البيانات التي قد تُجمع', text: 'على مالك المتجر تحديد البيانات التي يجمعها الموقع فعليًا، ومصدرها، وما إذا كانت بيانات الطلبات أو الحسابات أو الأجهزة أو ملفات الارتباط ضمن ذلك.' },
        { title: 'أغراض الاستخدام والمشاركة', text: 'على مالك المتجر توضيح أغراض استخدام البيانات، ومقدمي الخدمات الذين قد يتلقونها، وأي نقل للبيانات خارج بلد العميل.' },
        { title: 'الاحتفاظ والحماية', text: 'مدة الاحتفاظ بالبيانات، وإجراءات الحماية، ومواعيد الحذف أو إخفاء الهوية تحتاج إلى تحديد واعتماد من مالك المتجر.' },
        { title: 'خيارات العميل والتواصل', text: 'على مالك المتجر تحديد آلية طلب الوصول أو التصحيح أو الحذف، والبريد أو وسيلة التواصل المخصصة لطلبات الخصوصية.' },
        { title: 'تاريخ السريان والتحديث', text: 'تاريخ السريان وسجل التغييرات: [يُستكمل ويُعتمد من مالك المتجر قبل النشر].' },
      ],
    },
    en: {
      title: 'Privacy Policy',
      introduction: 'This is a review draft, not a final statement of the store’s practices.',
      approvalNotice: 'DRAFT — store-owner approval and legal review are required before publication or reliance.',
      sections: [
        { title: 'Information collected', text: 'The store owner must identify what information the site actually collects, its sources, and whether order, account, device, or cookie data is involved.' },
        { title: 'Use and sharing', text: 'The store owner must describe the purposes for using information, service providers that may receive it, and any transfer outside the customer’s country.' },
        { title: 'Retention and protection', text: 'Retention periods, safeguards, and deletion or de-identification practices must be specified and approved by the store owner.' },
        { title: 'Customer choices and contact', text: 'The store owner must define how customers may request access, correction, or deletion and provide an approved privacy contact channel.' },
        { title: 'Effective date and updates', text: 'Effective date and change history: [to be completed and approved by the store owner before publication].' },
      ],
    },
  },
  terms: {
    ar: {
      title: 'الشروط والأحكام',
      introduction: 'صفحة مسودة لتجميع البنود التي تحتاج إلى قرار وموافقة مالك المتجر.',
      approvalNotice: 'مسودة — لا تنشئ شروطًا تعاقدية. يجب استكمالها ومراجعتها قانونيًا قبل النشر.',
      sections: [
        { title: 'بيانات البائع ونطاق الخدمة', text: 'اسم الكيان القانوني وبيانات البائع ونطاق البيع الجغرافي: [يُستكمل بعد موافقة مالك المتجر].' },
        { title: 'الطلبات والأسعار', text: 'متى يُقبل الطلب، وكيف تُعالج أخطاء الأسعار أو نفاد المخزون أو إلغاء الطلب: [سياسة المتجر قيد الاعتماد].' },
        { title: 'الدفع', text: 'وسائل الدفع المقبولة، وتوقيت استحقاقها، وآلية التحقق من التحويلات: [يُستكمل ويُعتمد].' },
        { title: 'المحتوى والمنتجات', text: 'على مالك المتجر اعتماد وصف المنتجات، والصور، والأسعار، وأي شروط خاصة بها قبل النشر.' },
        { title: 'القانون والنزاعات', text: 'القانون الواجب التطبيق وآلية معالجة الشكاوى والنزاعات: [يحددهما مالك المتجر بعد مراجعة قانونية].' },
      ],
    },
    en: {
      title: 'Terms and Conditions',
      introduction: 'A draft page collecting terms that require store-owner decisions and approval.',
      approvalNotice: 'DRAFT — this is not a contractual set of terms. Complete and legally review it before publication.',
      sections: [
        { title: 'Seller identity and service scope', text: 'Legal entity, seller details, and geographic scope of sales: [to be completed with store-owner approval].' },
        { title: 'Orders and prices', text: 'When an order is accepted and how pricing errors, unavailable stock, or cancellations are handled: [store policy pending approval].' },
        { title: 'Payment', text: 'Accepted payment methods, when payment is due, and transfer-verification steps: [to be completed and approved].' },
        { title: 'Products and content', text: 'The store owner must approve product descriptions, images, prices, and any product-specific conditions before publication.' },
        { title: 'Governing law and disputes', text: 'Applicable law and complaint or dispute procedures: [to be determined by the store owner after legal review].' },
      ],
    },
  },
  returns: {
    ar: {
      title: 'سياسة الاستبدال والاسترجاع',
      introduction: 'لم تُعتمد بعد شروط الاستبدال أو الاسترجاع الخاصة بالمتجر.',
      approvalNotice: 'مسودة — لا تفترض مدة إرجاع أو استحقاق استرداد. يلزم اعتماد كل البنود من مالك المتجر.',
      sections: [
        { title: 'الأهلية والمدة', text: 'المنتجات المؤهلة والمدة المسموح بها لتقديم الطلب: [يحددها مالك المتجر].' },
        { title: 'حالة المنتج والاستثناءات', text: 'شروط التغليف والاستخدام، والمنتجات المستثناة إن وجدت: [تُحدد وتُراجع قانونيًا].' },
        { title: 'طريقة تقديم الطلب', text: 'قنوات التواصل والمعلومات أو الصور اللازمة لطلب الاستبدال أو الاسترجاع: [تُستكمل].' },
        { title: 'تكاليف الشحن والنتيجة', text: 'مسؤولية تكاليف الشحن، وخيارات الاستبدال، وطريقة وقيمة وتوقيت أي استرداد: [تُحدد بعد اعتماد المتجر].' },
      ],
    },
    en: {
      title: 'Returns and Exchanges Policy',
      introduction: 'The store’s return and exchange conditions have not yet been approved.',
      approvalNotice: 'DRAFT — no return window or refund entitlement is assumed. The store owner must approve every term.',
      sections: [
        { title: 'Eligibility and time window', text: 'Eligible products and the time allowed to submit a request: [to be set by the store owner].' },
        { title: 'Product condition and exclusions', text: 'Packaging and use requirements, plus any exclusions: [to be defined and legally reviewed].' },
        { title: 'How to request help', text: 'Approved contact channels and information or photos required for a request: [to be completed].' },
        { title: 'Shipping costs and outcome', text: 'Responsibility for shipping costs, exchange options, and any refund method, amount, or timing: [pending store approval].' },
      ],
    },
  },
  shipping: {
    ar: {
      title: 'سياسة الشحن والتوصيل',
      introduction: 'تُحدد الأسعار والمناطق الفعلية من إعدادات المتجر، وتحتاج تفاصيل السياسة إلى اعتماد.',
      approvalNotice: 'مسودة — لا تمثل وعدًا بمدة أو منطقة توصيل. اعتمدوا التفاصيل قبل النشر.',
      sections: [
        { title: 'مناطق الخدمة', text: 'المحافظات والمناطق التي يخدمها المتجر: [تُعتمد من مالك المتجر وتُطابق إعدادات الشحن].' },
        { title: 'رسوم الشحن', text: 'الرسوم وأي حد للشحن المجاني تُعرض وفق إعدادات المتجر عند الطلب؛ يجب على مالك المتجر مراجعة القيم المنشورة واعتمادها.' },
        { title: 'المدة والتتبع', text: 'المدة التقديرية لكل منطقة ومصدر تحديثات حالة الطلب: [تُحدد وتُعتمد دون ضمان غير مقصود].' },
        { title: 'تعذر التسليم والتأخير', text: 'إعادة المحاولة، وتغيير العنوان، والرسوم عند تعذر الاستلام، والتعامل مع التأخير: [تُحدد من مالك المتجر].' },
      ],
    },
    en: {
      title: 'Shipping and Delivery Policy',
      introduction: 'Live rates and service areas come from store settings; policy details still require approval.',
      approvalNotice: 'DRAFT — this does not promise a delivery time or service area. Approve the details before publication.',
      sections: [
        { title: 'Service areas', text: 'Governates and areas served by the store: [to be approved by the store owner and aligned with shipping settings].' },
        { title: 'Shipping charges', text: 'Charges and any free-shipping threshold are shown from store settings at checkout; the store owner must verify and approve the published values.' },
        { title: 'Estimated time and tracking', text: 'Area-specific estimates and how order-status updates are provided: [to be defined without implying an unapproved guarantee].' },
        { title: 'Failed delivery and delays', text: 'Redelivery, address changes, charges after an unsuccessful attempt, and delay handling: [to be set by the store owner].' },
      ],
    },
  },
  contact: {
    ar: {
      title: 'التواصل ودعم العملاء',
      introduction: 'لم تُحدد بيانات الدعم أو ساعات العمل في هذه الصفحة.',
      approvalNotice: 'يلزم إدخال وسائل تواصل صحيحة ومصرّح بنشرها من مالك المتجر قبل الاعتماد على هذه الصفحة.',
      sections: [
        { title: 'البريد الإلكتروني', text: 'بريد دعم العملاء: [يُضاف بعد تأكيد ملكيته ومراجعته].' },
        { title: 'الهاتف أو الرسائل', text: 'رقم الهاتف أو قناة المراسلة المعتمدة: [يُضاف بعد موافقة مالك المتجر].' },
        { title: 'ساعات العمل', text: 'أيام وساعات توفر الدعم والمنطقة الزمنية: [يحددها مالك المتجر].' },
        { title: 'معلومات الطلب', text: 'لا ترسلي بيانات دفع كاملة أو كلمات مرور. سيحدد المتجر الحد الأدنى من المعلومات اللازمة للتحقق من الطلب بعد اعتماد إجراء الدعم.' },
      ],
    },
    en: {
      title: 'Contact and Customer Support',
      introduction: 'Support contact details and service hours have not been supplied for this page.',
      approvalNotice: 'Add accurate, publication-approved contact channels before relying on this page.',
      sections: [
        { title: 'Email', text: 'Customer-support email: [add after confirming ownership and reviewing the address].' },
        { title: 'Phone or messaging', text: 'Approved phone number or messaging channel: [to be added with store-owner approval].' },
        { title: 'Support hours', text: 'Support days, hours, and time zone: [to be specified by the store owner].' },
        { title: 'Order information', text: 'Do not send full payment credentials or passwords. The store must define the minimum information needed to verify an order in its approved support procedure.' },
      ],
    },
  },
};

@Component({
  selector: 'app-store-policy-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="policy-page" [attr.dir]="store.lang() === 'ar' ? 'rtl' : 'ltr'">
      <article class="policy-card" *ngIf="policy() as page">
        <a class="back-link" routerLink="/">{{ store.lang() === 'ar' ? 'العودة إلى المتجر' : 'Back to store' }}</a>
        <p class="eyebrow">RABAH · {{ store.lang() === 'ar' ? 'معلومات المتجر' : 'Store information' }}</p>
        <h1>{{ page.title }}</h1>
        <p class="introduction">{{ page.introduction }}</p>
        <aside class="approval-notice" role="note">{{ page.approvalNotice }}</aside>
        <section class="policy-section" *ngFor="let section of page.sections">
          <h2>{{ section.title }}</h2>
          <p>{{ section.text }}</p>
        </section>
        <nav class="policy-links" [attr.aria-label]="store.lang() === 'ar' ? 'صفحات المتجر' : 'Store policies'">
          <a *ngFor="let link of policyLinks()" [routerLink]="link.path" [attr.aria-current]="link.slug === slug() ? 'page' : null">{{ link.title }}</a>
        </nav>
      </article>
      <article class="policy-card" *ngIf="!policy()">
        <h1>{{ store.lang() === 'ar' ? 'الصفحة غير متاحة' : 'Page not found' }}</h1>
        <a class="back-link" routerLink="/">{{ store.lang() === 'ar' ? 'العودة إلى المتجر' : 'Back to store' }}</a>
      </article>
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 60vh; padding: clamp(2rem, 7vw, 5rem) 1rem; background: #f7f3ed; color: #29221f; }
    .policy-card { box-sizing: border-box; width: min(850px, 100%); margin: 0 auto; padding: clamp(1.4rem, 5vw, 3.5rem); border: 1px solid rgba(var(--brand-burgundy-rgb), .12); border-radius: 1.4rem; background: #fffdf9; box-shadow: 0 20px 60px rgba(49, 31, 26, .07); }
    .back-link { display: inline-block; margin-bottom: 2rem; color: var(--brand-burgundy); font-weight: 700; text-decoration-thickness: 1px; text-underline-offset: .2em; }
    .eyebrow { margin: 0 0 .55rem; color: #a98756; font-size: .78rem; font-weight: 700; letter-spacing: .12em; }
    h1 { margin: 0; color: var(--brand-burgundy-deep); font-size: clamp(2rem, 5vw, 3.25rem); line-height: 1.2; }
    .introduction { margin: 1rem 0 1.5rem; color: #675a50; font-size: 1.05rem; line-height: 1.8; }
    .approval-notice { padding: 1rem 1.2rem; border-inline-start: 4px solid #b89a63; border-radius: .6rem; background: #f5eee4; color: #573b26; line-height: 1.7; }
    .policy-section { padding: 1.4rem 0; border-bottom: 1px solid #eee5db; }
    .policy-section h2 { margin: 0 0 .45rem; color: var(--brand-burgundy); font-size: 1.1rem; }
    .policy-section p { margin: 0; color: #645a52; line-height: 1.9; }
    .policy-links { display: flex; flex-wrap: wrap; gap: .6rem; margin-top: 1.7rem; }
    .policy-links a { padding: .5rem .75rem; border: 1px solid #e6d9cd; border-radius: 999px; color: var(--brand-burgundy); font-size: .88rem; text-decoration: none; }
    .policy-links a[aria-current="page"] { border-color: var(--brand-burgundy); background: var(--brand-burgundy); color: #fffdf9; }
    @media (max-width: 520px) { :host { padding-inline: .75rem; } .policy-card { border-radius: 1rem; } }
  `],
})
export class StorePolicyPageComponent {
  readonly store = inject(StoreService);
  private readonly route = inject(ActivatedRoute);
  readonly slug = toSignal(this.route.paramMap.pipe(map((params) => params.get('slug') ?? '')), { initialValue: '' });
  readonly policy = computed(() => policies[this.slug()]?.[this.store.lang()]);
  readonly policyLinks = computed(() => Object.entries(policies).map(([slug, copy]) => ({
    slug,
    title: copy[this.store.lang()].title,
    path: `/policies/${slug}`,
  })));
}
