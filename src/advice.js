// Short, general advice per level. Not medical advice: the page always says to follow the doctor's own asthma plan.
export const CAUSES = { dust: 'غبار', particles: 'جسيمات عالقة في الهواء', ozone: 'الأوزون' };

export function advice(level, condition = 'none', cause = 'particles') {
  const asthma = condition === 'asthma' || condition === 'asthma-poor';
  const out = [];
  if (level === null || level === undefined) return ['لا تتوفر بيانات كافية لهذه الساعة.'];
  if (level === 0) {
    out.push('الهواء مناسب للأنشطة الخارجية.');
    if (asthma) out.push('احرص على أن يكون بخاخ الإنقاذ معك كالعادة.');
    return out;
  }
  if (level === 1) {
    out.push('يمكن الخروج، لكن يُفضَّل تخفيف الجهد الشاق في الخارج لمن لديه حساسية.');
    if (asthma) out.push('تأكد أن بخاخ الإنقاذ معك وغير منتهي الصلاحية.');
    return out;
  }
  out.push('يُفضَّل تقليل الوقت خارج المنزل وتأجيل الرياضة الخارجية.');
  out.push('أغلق النوافذ، وإن كان المكيّف يدعم وضع إعادة التدوير الداخلي فشغّله.');
  if (cause === 'dust') out.push('عند الخروج للضرورة، كمامة من نوع N95 أو KN95 تقلّل استنشاق الغبار أكثر من الكمامة العادية.');
  if (cause === 'ozone') out.push('الأوزون يرتفع غالباً بعد الظهر؛ الصباح الباكر عادةً أفضل للخروج.');
  if (asthma) out.push('اتبع خطة الربو المكتوبة من طبيبك، وتأكد أن بخاخ الإنقاذ معك.');
  else if (condition === 'allergy') out.push('اغسل وجهك وغيّر ملابسك بعد العودة إلى البيت.');
  if (level === 3) out.push('إن ظهر ضيق نفس أو صفير في الصدر أو سعال مستمر فاتبع خطتك العلاجية واطلب الرعاية الطبية عند الحاجة.');
  return out;
}

export function headline(level) {
  return ['الهواء مناسب الآن', 'الهواء متوسط الجودة', 'الهواء غير مريح لأصحاب الحساسية', 'الهواء سيّئ، تجنّب الخروج إن أمكن'][level] ?? 'لا توجد بيانات';
}
