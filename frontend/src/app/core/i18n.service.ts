import {Injectable,signal} from '@angular/core';
export type Lang='en'|'ar';
const D:Record<string,{en:string;ar:string}>={
 workspace:{en:'WORKSPACE',ar:'مساحة العمل'},organizations:{en:'Organizations',ar:'المؤسسات'},overview:{en:'Overview',ar:'نظرة عامة'},
 todo:{en:'Todo',ar:'مهامي'},assignedToMe:{en:'Assigned to me',ar:'مُسندة إليّ'},assignedByMe:{en:'Assigned by me',ar:'أسندتها للآخرين'},
 myLists:{en:'MY LISTS',ar:'قوائمي'},allCategories:{en:'All categories',ar:'كل التصنيفات'},noCategories:{en:'No categories yet',ar:'لا توجد تصنيفات بعد'},
 calendar:{en:'Calendar',ar:'التقويم'},personal:{en:'PERSONAL',ar:'شخصي'},notifications:{en:'Notifications',ar:'الإشعارات'},
 trash:{en:'Trash',ar:'سلة المحذوفات'},reviewQueue:{en:'Review queue',ar:'قائمة المراجعة'},administration:{en:'ADMINISTRATION',ar:'الإدارة'},
 adminPanel:{en:'Admin panel',ar:'لوحة الإدارة'},signOut:{en:'Sign out',ar:'تسجيل الخروج'},system:{en:'System',ar:'النظام'},
 light:{en:'Light',ar:'فاتح'},dark:{en:'Dark',ar:'داكن'},openTask:{en:'Open task',ar:'فتح المهمة'},viewNotifications:{en:'View notifications',ar:'عرض الإشعارات'},
 artEyebrow:{en:'YOUR WORKSPACE, IN FLOW',ar:'مساحة عملك، بانسيابية'},heroA:{en:'Make space for',ar:'أفسح المجال'},heroB:{en:'great work.',ar:'لعمل رائع.'},
 heroP:{en:'Plan clearly, work together, and move every task forward.',ar:'خطّط بوضوح، اعملوا معاً، وحرّك كل مهمة للأمام.'},
 heroSmall:{en:'A calmer way to get things done.',ar:'طريقة أهدأ لإنجاز المهام.'},
 welcomeBack:{en:'WELCOME BACK',ar:'أهلاً بعودتك'},getStarted:{en:'GET STARTED',ar:'ابدأ الآن'},
 signInTitle:{en:'Sign in to your workspace',ar:'سجّل الدخول إلى مساحة عملك'},createTitle:{en:'Create your account',ar:'أنشئ حسابك'},
 signInSub:{en:'Enter your details to continue.',ar:'أدخل بياناتك للمتابعة.'},createSub:{en:'Create your personal workspace account.',ar:'أنشئ حسابك الشخصي.'},
 fname:{en:'First name',ar:'الاسم الأول'},lname:{en:'Last name',ar:'اسم العائلة'},username:{en:'Username',ar:'اسم المستخدم'},
 chooseUser:{en:'Choose a username',ar:'اختر اسم مستخدم'},email:{en:'Email address',ar:'البريد الإلكتروني'},password:{en:'Password',ar:'كلمة المرور'},
 min8:{en:'At least 8 characters',ar:'8 أحرف على الأقل'},forgot:{en:'Forgot password?',ar:'نسيت كلمة المرور؟'},wait:{en:'Please wait…',ar:'لحظة من فضلك…'},
 signIn:{en:'Sign in',ar:'تسجيل الدخول'},createAccount:{en:'Create account',ar:'إنشاء حساب'},newTo:{en:'New to TaskFlow?',ar:'جديد على TaskFlow؟'},
 haveAcc:{en:'Already have an account?',ar:'لديك حساب بالفعل؟'},createAnAccount:{en:'Create an account',ar:'أنشئ حساباً'},
 profile:{en:'Profile',ar:'الملف الشخصي'},more:{en:'More',ar:'المزيد'},language:{en:'Language',ar:'اللغة'},themeLbl:{en:'Theme',ar:'المظهر'},search:{en:'Search or jump to…',ar:'ابحث أو انتقل إلى…'},collapse:{en:'Collapse sidebar',ar:'طيّ الشريط الجانبي'}
};
@Injectable({providedIn:'root'})
export class I18nService{
 readonly lang=signal<Lang>(this.initial());
 constructor(){this.apply();}
 t(key:string):string{return D[key]?.[this.lang()]??key;}
 toggle():void{this.set(this.lang()==='ar'?'en':'ar');}
 set(l:Lang):void{this.lang.set(l);try{localStorage.setItem('todos_lang',l);}catch{}this.apply();}
 private initial():Lang{try{const s=localStorage.getItem('todos_lang');if(s==='ar'||s==='en')return s;}catch{}return navigator.language?.startsWith('ar')?'ar':'en';}
 private apply():void{const h=document.documentElement;h.lang=this.lang();h.dir=this.lang()==='ar'?'rtl':'ltr';}
}
