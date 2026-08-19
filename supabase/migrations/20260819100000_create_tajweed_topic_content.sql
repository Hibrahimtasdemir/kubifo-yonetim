-- Educational content layer for the Tajweed tracking module.
-- The text below is original KUBIFO pedagogical content aligned with the
-- existing Tajweed topic catalog. It is intentionally concise and child-friendly
-- rather than a verbatim copy of the source PDF.

create table if not exists public.tajweed_topic_content (
  id uuid primary key default gen_random_uuid(),
  tajweed_topic_id uuid not null
    references public.tajweed_topics(id) on delete cascade,
  locale text not null,
  short_description text not null,
  explanation text not null,
  rule_letters text,
  example_arabic text,
  example_transliteration text,
  example_explanation text,
  teaching_tip text,
  visual_key text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint tajweed_topic_content_locale_check
    check (locale in ('tr', 'de')),
  constraint tajweed_topic_content_short_description_check
    check (char_length(trim(short_description)) between 1 and 1000),
  constraint tajweed_topic_content_explanation_check
    check (char_length(trim(explanation)) between 1 and 4000),
  constraint tajweed_topic_content_rule_letters_check
    check (rule_letters is null or char_length(rule_letters) <= 250),
  constraint tajweed_topic_content_example_arabic_check
    check (example_arabic is null or char_length(example_arabic) <= 1000),
  constraint tajweed_topic_content_example_transliteration_check
    check (
      example_transliteration is null
      or char_length(example_transliteration) <= 1000
    ),
  constraint tajweed_topic_content_example_explanation_check
    check (
      example_explanation is null
      or char_length(example_explanation) <= 2000
    ),
  constraint tajweed_topic_content_teaching_tip_check
    check (teaching_tip is null or char_length(teaching_tip) <= 2000),
  constraint tajweed_topic_content_visual_key_check
    check (
      visual_key is null
      or visual_key ~ '^[a-z0-9_-]+$'
    ),
  constraint tajweed_topic_content_unique_locale
    unique (tajweed_topic_id, locale)
);

comment on table public.tajweed_topic_content is
  'Tecvid konu kataloğuna bağlı TR/DE öğretici açıklama, örnek ve görsel anahtarı.';

create index if not exists tajweed_topic_content_topic_locale_idx
  on public.tajweed_topic_content (tajweed_topic_id, locale)
  where is_active = true;

drop trigger if exists set_tajweed_topic_content_updated_at
  on public.tajweed_topic_content;

create trigger set_tajweed_topic_content_updated_at
  before update on public.tajweed_topic_content
  for each row execute function public.set_updated_at();

alter table public.tajweed_topic_content enable row level security;

revoke all on table public.tajweed_topic_content from anon, authenticated;
grant all on table public.tajweed_topic_content to service_role;

drop policy if exists tajweed_topic_content_service_role_all
  on public.tajweed_topic_content;

create policy tajweed_topic_content_service_role_all
  on public.tajweed_topic_content
  for all
  to service_role
  using (true)
  with check (true);

-- ---------------------------------------------------------------------------
-- First teaching-content pilot
-- Topics: İzhar, İdgam Me'algünne, İklâb, İhfâ, Medd-i Tabii.
-- Once the UI is approved, the same model will be populated for all topics.
-- ---------------------------------------------------------------------------

with content_rows (
  topic_code,
  locale,
  short_description,
  explanation,
  rule_letters,
  example_arabic,
  example_transliteration,
  example_explanation,
  teaching_tip,
  visual_key
) as (
  values
    (
      'izhar',
      'tr',
      'Cezimli nûn veya tenvin, boğaz harflerinden biriyle karşılaşınca açık ve net okunur.',
      'İzhar, “açık okumak” demektir. Cezimli nûn (نْ) veya tenvinden sonra boğaz harflerinden biri gelirse nûn sesi gizlenmez ve sonraki harfe katılmaz. Nûn kendi sesiyle belirgin okunur; ardından gelen harf ayrı ve temiz şekilde başlatılır.',
      'ء ه ع ح غ خ',
      'مِنْ هَادٍ',
      'min hâdin',
      'Burada cezimli nûndan sonra ه gelir. Nûn sesi açıkça duyulur ve ه harfine katılmaz.',
      'Önce öğrenciden “n” sesini net çıkarmasını, sonra boğaz harfini ayrı başlatmasını iste. Ekstra geniz uzatması yaptırma.',
      'nun-tanwin-izhar'
    ),
    (
      'izhar',
      'de',
      'Steht nach Nūn sākin oder Tanwīn ein Kehllaut, wird das Nūn klar und deutlich ausgesprochen.',
      'Iẓhār bedeutet „deutlich aussprechen“. Folgt auf Nūn sākin (نْ) oder Tanwīn einer der Kehllaute, wird der Nūn-Laut weder verborgen noch mit dem nächsten Buchstaben verschmolzen. Das Nūn bleibt hörbar und der folgende Buchstabe beginnt deutlich.',
      'ء ه ع ح غ خ',
      'مِنْ هَادٍ',
      'min hādin',
      'Nach dem Nūn sākin folgt hier ه. Das Nūn bleibt deutlich hörbar und wird nicht mit ه verbunden.',
      'Lass den Schüler zuerst ein klares „n“ sprechen und danach den Kehllaut getrennt beginnen. Keine zusätzliche Nasalverlängerung einbauen.',
      'nun-tanwin-izhar'
    ),

    (
      'idgham_with_ghunnah',
      'tr',
      'Cezimli nûn veya tenvin, ي ن م و harflerinden önce gelirse sonraki harfe ğunne ile katılır.',
      'İdgam, bir sesi sonraki harfe katmak demektir. Cezimli nûn veya tenvinden sonra ي، ن، م، و harflerinden biri geldiğinde nûn/tenvin sesi bağımsız okunmaz; sonraki harfe kaynaştırılır. Okuyuşta genizden gelen ğunne sesi yaklaşık iki hareke hissedilir.',
      'ي ن م و',
      'مَنْ يَقُولُ',
      'men yekûlü',
      'Burada cezimli nûndan sonra ي gelir. Nûn sesi yâ harfine katılır ve okuyuş ğunne ile yumuşak biçimde birleştirilir.',
      'Öğrencinin iki ayrı kelimeyi sertçe ayırmasını engelle. Nûndan sonraki harfe geçişi kesmeden, ğunneyi yaklaşık iki hareke hissettir.',
      'nun-tanwin-idgham-ghunnah'
    ),
    (
      'idgham_with_ghunnah',
      'de',
      'Steht nach Nūn sākin oder Tanwīn einer der Buchstaben ي ن م و, wird der Laut mit Ghunnah in den folgenden Buchstaben eingefügt.',
      'Idghām bedeutet, einen Laut mit dem folgenden Buchstaben zu verbinden. Folgt auf Nūn sākin oder Tanwīn ي، ن، م oder و, wird das Nūn bzw. Tanwīn nicht selbstständig ausgesprochen. Der Laut geht in den nächsten Buchstaben über; dabei ist eine nasale Ghunnah von ungefähr zwei Zählzeiten hörbar.',
      'ي ن م و',
      'مَنْ يَقُولُ',
      'man yaqūlu',
      'Nach dem Nūn sākin folgt ي. Das Nūn geht in den Yā-Laut über und wird mit Ghunnah verbunden.',
      'Achte darauf, dass der Schüler die beiden Wörter nicht hart trennt. Der Übergang soll fließend sein und die Ghunnah ungefähr zwei Zählzeiten dauern.',
      'nun-tanwin-idgham-ghunnah'
    ),

    (
      'iqlab',
      'tr',
      'Cezimli nûn veya tenvin, ب harfinden önce gelirse gizli bir mîm sesine çevrilerek ğunne ile okunur.',
      'İklâb, “dönüştürmek” demektir. Cezimli nûn veya tenvinden sonra ب geldiğinde nûn sesi doğrudan okunmaz. Ses, dudaklar tamamen kapanmadan gizli bir mîm sesine yaklaştırılır ve ğunne ile okunur. Ardından ب harfine geçilir.',
      'ب',
      'مِنْ بَعْدِ',
      'min ba‘di',
      'Burada cezimli nûndan sonra ب gelir. Nûn sesi gizli bir mîm sesine dönüşür; ğunne yapıldıktan sonra ب okunur.',
      'Dudakları mîm için çok erken ve sert kapattırma. Öğrenci önce geniz sesini hissetsin, ardından ب için dudaklarını kapatsın.',
      'nun-tanwin-iqlab'
    ),
    (
      'iqlab',
      'de',
      'Steht nach Nūn sākin oder Tanwīn ein ب, wird der Nūn-Laut in einen verborgenen Mīm-Laut mit Ghunnah umgewandelt.',
      'Iqlāb bedeutet „umwandeln“. Folgt auf Nūn sākin oder Tanwīn der Buchstabe ب, wird das Nūn nicht direkt gesprochen. Der Laut nähert sich einem verborgenen Mīm an und wird mit Ghunnah gelesen. Danach folgt der Buchstabe ب.',
      'ب',
      'مِنْ بَعْدِ',
      'min baʿdi',
      'Nach dem Nūn sākin folgt ب. Der Nūn-Laut wird zu einem verborgenen Mīm-Laut; nach der Ghunnah wird ب gesprochen.',
      'Die Lippen nicht zu früh fest schließen lassen. Zuerst die Nasalierung hörbar machen, dann die Lippen für ب schließen.',
      'nun-tanwin-iqlab'
    ),

    (
      'ikhfa',
      'tr',
      'Cezimli nûn veya tenvin, ihfâ harflerinden önce gelirse nûn sesi tam açık okunmadan ğunne ile gizlenir.',
      'İhfâ, “gizlemek” demektir. Cezimli nûn veya tenvinden sonra 15 ihfâ harfinden biri geldiğinde nûn sesi ne İzhar gibi tamamen açık okunur ne de İdgam gibi tamamen sonraki harfe katılır. Ses, sonraki harfin çıkış yerine hazırlanırken genizden gelen ğunne ile gizli biçimde okunur.',
      'ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك',
      'مِنْ شَرِّ',
      'min şerri',
      'Burada cezimli nûndan sonra ش gelir. Nûn tam belirgin söylenmez; ğunne korunarak şîn harfine hazırlanılır.',
      'Öğrenciye “n” sesini tam kapattırma veya tamamen yok ettirme. İki uç arasında, yaklaşık iki harekelik geniz sesiyle geçiş yaptır.',
      'nun-tanwin-ikhfa'
    ),
    (
      'ikhfa',
      'de',
      'Steht nach Nūn sākin oder Tanwīn einer der Ikhfāʾ-Buchstaben, wird der Nūn-Laut mit Ghunnah verborgen gelesen.',
      'Ikhfāʾ bedeutet „verbergen“. Folgt auf Nūn sākin oder Tanwīn einer der 15 Ikhfāʾ-Buchstaben, wird das Nūn weder so deutlich wie beim Iẓhār gesprochen noch vollständig wie beim Idghām in den nächsten Buchstaben eingefügt. Der Laut wird mit einer nasalen Ghunnah verborgen gesprochen, während sich die Aussprache bereits auf den folgenden Buchstaben vorbereitet.',
      'ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك',
      'مِنْ شَرِّ',
      'min sharri',
      'Nach dem Nūn sākin folgt ش. Das Nūn wird nicht vollständig deutlich gesprochen; die Ghunnah bleibt hörbar und führt zum Schīn über.',
      'Der Schüler soll das „n“ weder ganz deutlich sprechen noch vollständig verschlucken. Übe den Mittelweg mit ungefähr zwei Zählzeiten Ghunnah.',
      'nun-tanwin-ikhfa'
    ),

    (
      'madd_tabii',
      'tr',
      'Aslî medde başka bir uzatma sebebi eklenmez; med harfi iki hareke uzatılır.',
      'Medd-i Tabii, temel uzatmadır. Fethadan sonra elif (ا), dammeden sonra sakin vav (و) veya kesradan sonra sakin yâ (ي) geldiğinde ve ayrıca hemze ya da sükûn gibi başka bir med sebebi bulunmadığında ses iki hareke uzatılır. Bu ölçü diğer med çeşitlerini öğrenmek için temel kabul edilir.',
      'ا و ي',
      'قَالَ',
      'kâle / qāla',
      'قَ sesinden sonra elif med harfi gelir. “Kâ” bölümü iki hareke uzatılır; gereğinden kısa veya uzun okunmaz.',
      'İki harekeyi çocuklara iki eşit parmak vuruşu veya iki düzenli sayım ile hissettir. Amaç süreyi sabitlemek, sesi gereksiz uzatmamaktır.',
      'madd-tabii'
    ),
    (
      'madd_tabii',
      'de',
      'Beim natürlichen Madd liegt kein zusätzlicher Verlängerungsgrund vor; der Madd-Buchstabe wird zwei Zählzeiten gedehnt.',
      'Madd Ṭabīʿī ist die grundlegende Dehnung. Auf Fatḥa folgt Alif (ا), auf Ḍamma ein ruhendes Wāw (و) oder auf Kasra ein ruhendes Yāʾ (ي). Wenn kein weiterer Grund wie Hamza oder Sukūn hinzukommt, wird der Laut zwei Zählzeiten gedehnt. Dieses Maß ist die Grundlage für die späteren Madd-Regeln.',
      'ا و ي',
      'قَالَ',
      'qāla',
      'Nach dem قَ folgt Alif als Madd-Buchstabe. Der Laut „qā“ wird zwei Zählzeiten gedehnt – weder zu kurz noch unnötig lang.',
      'Lass den Schüler die zwei Zählzeiten mit zwei gleichmäßigen Fingerbewegungen oder Zählpunkten fühlen. So wird die Länge stabil und nachvollziehbar.',
      'madd-tabii'
    )
)
insert into public.tajweed_topic_content (
  tajweed_topic_id,
  locale,
  short_description,
  explanation,
  rule_letters,
  example_arabic,
  example_transliteration,
  example_explanation,
  teaching_tip,
  visual_key,
  is_active
)
select
  topic.id,
  content_rows.locale,
  content_rows.short_description,
  content_rows.explanation,
  content_rows.rule_letters,
  content_rows.example_arabic,
  content_rows.example_transliteration,
  content_rows.example_explanation,
  content_rows.teaching_tip,
  content_rows.visual_key,
  true
from content_rows
join public.tajweed_topics topic
  on topic.topic_code = content_rows.topic_code
on conflict (tajweed_topic_id, locale) do update
set
  short_description = excluded.short_description,
  explanation = excluded.explanation,
  rule_letters = excluded.rule_letters,
  example_arabic = excluded.example_arabic,
  example_transliteration = excluded.example_transliteration,
  example_explanation = excluded.example_explanation,
  teaching_tip = excluded.teaching_tip,
  visual_key = excluded.visual_key,
  is_active = true,
  updated_at = now();