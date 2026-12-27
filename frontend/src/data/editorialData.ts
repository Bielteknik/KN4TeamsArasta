import {
  CraftLearningCategory,
  CraftLearningItem,
  CraftLearningLevel,
  CustomerAccountPreferences,
  CustomerLearningProgress,
  CustomerMessageThread,
  CustomerProfile,
  EditorialStory,
  StoryCategory,
} from '../types/mall';
import { IMAGES } from './mallData';

export const STORY_CATEGORIES: readonly StoryCategory[] = [
  'Ustaların Hikâyesi',
  "Anadolu'nun El Sanatları",
  'Üreticilerin Dünyası',
  'Bir Ürünün Yolculuğu',
  'Atölyeden Notlar',
  'Gelenek ve Modern Yaşam',
  'Genç Ustalar',
  'Malzeme ve Teknikler',
];

export const PHASE7_EDITORIAL_STORIES: EditorialStory[] = [
  {
    id: 'story-1',
    slug: 'igne-ucunda-bir-omur',
    kicker: 'Ustaların Hikâyesi · Nallıhan, Ankara',
    title: 'İğne Ucunda Bir Ömür: Nallıhan İpeği ve On Dört Kadının Sabah Mesaisi',
    spot: 'Geleneksel çeyiz sandıklarının sessizliğinde saklanan ipek iğne oyası, Nigar Çetin ve Nallıhanlı kadınların sabrıyla bugünün gündelik sofralarına nasıl taşınıyor?',
    excerpt:
      'İpek ipliklerin tek düğümle biçim bulduğu Nallıhan atölyesinde, geleneksel oya kültürünün modern masa tekstillerine dönüşümünü dinledik.',
    author: 'Ece Vardar',
    authorRole: 'Editör & Röportaj',
    readTime: '6 dk okuma',
    date: '18 Aralık 2026',
    location: 'Nallıhan, Ankara',
    image: IMAGES.kadinEmegi,
    coverCaption:
      'Nallıhan taş avlusunda sabah ışığıyla hazırlanan ham keten runner ve ipek iğne oyası kenar işçiliği.',
    category: 'Ustaların Hikâyesi',
    isEditorPick: true,
    popularityRank: 1,
    pullQuote:
      'Bir iğne oyasını aceleyle bitiremezsiniz; her düğümün gerginliği, o günkü huzurunuzun ve emeğinizin izini taşır.',
    pullQuoteAuthor: "Nigar Çetin · Nigar'ın El İşleri",
    bodyParagraphs: [
      'Nallıhan’ın serin sabahında, ahşap pencerelerden içeri süzülen ilk gün ışığı geniş keten masanın üzerine düşüyor. Çay bardaklarının tıkırtısı yerini kısa süre içinde ipek ipliklerin ritmik çekişine bırakıyor.',
      'Nigar Çetin, otuz yılı aşkın süredir yalnızca düğüm atmayı değil, bu düğümün bugünün evlerinde nasıl yaşayacağını da düşünüyor.',
    ],
    sections: [
      {
        heading: 'Sandıktan Gündelik Sofraya Uzanan Sessiz Dönüşüm',
        paragraphs: [
          'Uzun yıllar boyunca iğne oyası yalnızca çeyiz sandıklarının en alt katında saklanan, yılda bir kez havalandırılan özel bir hatıra olarak görüldü. Nigar Usta ve birlikte çalıştığı on dört kadın, bu algıyı değiştirmek için işe kumaş seçiminden başladı.',
          'Parlak sentetik kumaşlar yerine yıkanmış doğal ham keten, abartılı renkler yerine kır çiçeği, adaçayı ve ham ipek tonları tercih edildi. Böylece tek bir düğüm tekniği korunurken, ortaya bugünün sade sofralarına eşlik eden zamansız runnerlar ve peçete takımları çıktı.',
        ],
        photoLayout: 'wide',
        photos: [
          {
            src: IMAGES.detailIgneOyasi,
            caption:
              'Tek tek elde bükülen doğal ipek ipliklerle işlenmiş Nallıhan kır çiçeği motifi yakından görünümü.',
          },
        ],
      },
      {
        heading: 'On Dört Kadının Ortak Ritmi',
        paragraphs: [
          'Atölyede herkesin eli farklı bir aşamada ustalaşmış. Kimi kenar zürafasını milimetrik bir düzenle çekiyor, kimi çiçek katmanlarını üç boyutlu biçimlendiriyor, kimi de kanaviçe ve kasnak nakışıyla keten dokuyu tamamlıyor.',
          'Sipariş geldiğinde parça tek bir elde değil, aynı sofrada buluşan kadınların dayanışmasıyla tamamlanıyor. Ürün paketlenirken içine o parçayı işleyen ustanın adı ve bakım notu ekleniyor.',
        ],
        quote: {
          text: 'Alıcı sadece bir örtü satın almıyor; bir ustanın haftalar süren göz nurunu kendi evinin hikâyesine davet ediyor.',
          attribution: "Nigar Çetin · Nallıhan Atölyesi",
        },
        photoLayout: 'diptych',
        photos: [
          {
            src: IMAGES.detailEmbroideryHoop,
            caption: 'Ahşap kasnakta botanik nakış ve keten servis hazırlığı.',
          },
          {
            src: IMAGES.nigarCeyizBohcasi,
            caption: 'Tamamlanan ipek oyalı çeyiz bohçası ve keten örtü takımı.',
          },
        ],
      },
    ],
    workshopGallery: [
      { src: IMAGES.tradIgneBasortu, caption: 'İpek iğne oyalı başörtüsü kenar detayı' },
      { src: IMAGES.tradKanaviceHavlu, caption: 'Kanaviçe gül motifli çeyiz havluları' },
      { src: IMAGES.tradDantelSehpa, caption: 'El tığı işi krem dantel sehpa örtüsü' },
    ],
    featuredStoreId: 'store-nallihan',
    featuredArtisanName: 'Nigar Çetin',
    relatedProductIds: ['prod-kadin-1', 'prod-kadin-4', 'prod-kadin-8'],
    relatedStorySlugs: [
      'annemden-kalan-ilmek',
      'anadolunun-el-emegi',
      'modern-sofralarda-el-dokumasi',
    ],
  },
  {
    id: 'story-2',
    slug: 'annemden-kalan-ilmek',
    kicker: 'Üreticilerin Dünyası · Nallıhan & Muğla',
    title: 'Annemden Kalan İlmek: Ev İçindeki Emeğin Bağımsız Mağazaya Dönüşümü',
    spot: 'Kuşaktan kuşağa aktarılan tığ işi, kanaviçe ve dantel bilgisi, dijital pazaryeri sayesinde kadın üreticiler için sürdürülebilir bir ekonomik özgürlüğe nasıl dönüşüyor?',
    excerpt:
      'Evlerde sessizce örülen dantel ve kanaviçelerin gerçek değerini bulduğu bağımsız kadın atölyelerinin üretim hikâyesi.',
    author: 'Selma Karahan',
    authorRole: 'Kültür & Üretim Yazarı',
    readTime: '5 dk okuma',
    date: '15 Aralık 2026',
    location: 'Ankara & Muğla',
    image: IMAGES.crochetLaceTablecloth,
    coverCaption:
      'Doğal pamuk iplikle elde örülmüş kenar dantelli keten masa örtüsü ve gün ışığında dokuma detayları.',
    category: 'Üreticilerin Dünyası',
    popularityRank: 4,
    pullQuote:
      'Annemin bana akşam lambası altında öğrettiği ilk ilmek, bugün kızımın üniversite masrafını karşılayan kendi markamızın temelidir.',
    pullQuoteAuthor: "Nigar Çetin & Atölye Kadınları",
    bodyParagraphs: [
      'Anadolu’nun neredeyse her evinde, bir annenin ya da anneannenin elinden çıkmış en az bir dantel örtü, bir kanaviçe havlu ya da tığ işi kese bulunur. Yıllarca bu büyük emek yalnızca “ev işi” olarak anıldı; karşılığı çoğu zaman görünmez kaldı.',
      'Bugün durum değişiyor. Kendi fotoğrafını çeken, kendi üretim takvimini planlayan ve doğrudan alıcıyla iletişim kuran kadın ustalar, emeğin gerçek değerini yeniden tanımlıyor.',
    ],
    sections: [
      {
        heading: 'Görünmeyen Emekten İmzalı Üretime',
        paragraphs: [
          'Bir tığ işi masa örtüsünün kenar dantelini bitirmek ortalama kırk saatlik kesintisiz dikkat gerektiriyor. Üreticiler artık bu emeği aracı komisyonlarına bırakmak yerine kendi mağazalarında, şeffaf üretim süreleri ve malzeme hikâyeleriyle sunuyor.',
          'Alıcılar, ürünün hangi şehirde, hangi iplikle ve kaç günde hazırlandığını gördüğünde fiyatın değil, işçiliğin kıymetini konuşmaya başlıyor.',
        ],
        photoLayout: 'diptych',
        photos: [
          {
            src: IMAGES.macrameKanavice,
            caption: 'Kanaviçe kırlent ve doğal pamuk makrome duvar panosu birlikteliği.',
          },
          {
            src: IMAGES.tradNakisServis,
            caption: 'Botanik el nakışlı keten Amerikan servis takımı.',
          },
        ],
      },
      {
        heading: 'Kuşaklar Arasında Yeni Bir Dil',
        paragraphs: [
          'Eski motif defterleri artık genç tasarımcıların çizimleriyle buluşuyor. Geleneksel gül ve başak kanaviçeleri, sade keten havlularda ve yastıklarda ferah bir kompozisyonla yeniden hayat buluyor.',
        ],
        quote: {
          text: 'El işi yalnızca geçmişe özlem değildir; doğru malzeme ve özenle geleceğin en sürdürülebilir üretim biçimidir.',
          attribution: 'Zehra Aksoy · Muğla Keten & Makrome Yaşam Evi',
        },
      },
    ],
    workshopGallery: [
      { src: IMAGES.portraitFatma, caption: 'Atölyede gün sonu iplik ve motif seçimi' },
      { src: IMAGES.tradKanaviceHavlu, caption: 'Keten üzerine geleneksel kanaviçe işleme' },
      { src: IMAGES.kadinEmegi, caption: 'Hazır siparişe dönen masa tekstili koleksiyonu' },
    ],
    featuredStoreId: 'store-nallihan',
    featuredArtisanName: 'Nigar Çetin',
    relatedProductIds: ['prod-kadin-2', 'prod-kadin-3', 'prod-kadin-5'],
    relatedStorySlugs: [
      'igne-ucunda-bir-omur',
      'modern-sofralarda-el-dokumasi',
      'nikah-keselerinde-yasayan-hatiralar',
    ],
  },
  {
    id: 'story-3',
    slug: 'bir-oyuncagin-hikayesi',
    kicker: 'Bir Ürünün Yolculuğu · Bozcaada, Çanakkale',
    title: 'Bir Oyuncağın Hikâyesi: Organik Pamuk İplikten İlk Uyku Arkadaşına',
    spot: 'Parlak plastik oyuncakların gürültülü dünyasına karşı, Bozcaada’da doğal pamuk iplik ve kayın ağacıyla hazırlanan bir amigurumi ayıcığın adım adım yolculuğu.',
    excerpt:
      'İplik seçiminden güvenli göz nakışına, yıkanabilir yün dolgudan keten keselere kadar bir el örgüsü oyuncağın 18 saatlik üretim süreci.',
    author: 'Dilara Tunç',
    authorRole: 'Yaşam & Tasarım Editörü',
    readTime: '5 dk okuma',
    date: '12 Aralık 2026',
    location: 'Bozcaada, Çanakkale',
    image: IMAGES.amigurumiNursery,
    coverCaption:
      'Aylin Yılmaz’ın Bozcaada atölyesinden organik pamuk amigurumi ayıcık, tilki ve doğal örgü bebek odası seti.',
    category: 'Bir Ürünün Yolculuğu',
    isEditorPick: true,
    popularityRank: 3,
    pullQuote:
      'Bir bebeğin ağzına götürebileceği, sarılarak uyuyabileceği bir oyuncakta hiçbir detay şansa bırakılamaz.',
    pullQuoteAuthor: "Aylin Yılmaz · Aylin'in Örgü Dünyası",
    bodyParagraphs: [
      'Bozcaada’nın rüzgârlı bir sonbahar öğleden sonrasında, Aylin Yılmaz’ın masasında yalnızca dört malzeme var: GOTS sertifikalı organik pamuk yumakları, ince uçlu bambu tığ, yıkanabilir doğal elyaf ve keten kumaş parçaları.',
      'Tek bir amigurumi ayıcık ve keten elbiseli bez bebek, seri üretimin saniyelik kalıplarından çok uzak, tamamen elde sayılan yüzlerce sık iğne ilmeğiyle şekilleniyor.',
    ],
    sections: [
      {
        heading: 'İlk Adım: Çocuk Tenine Dost İplik ve Düğme Yerine Nakış',
        paragraphs: [
          'Aylin Usta, 0–3 yaş grubu için hazırladığı hiçbir oyuncakta plastik kilitli göz veya kopabilecek düğme kullanmıyor. Yüz ifadeleri tamamen pamuk iplikle işleniyor; böylece hem güvenli hem de her oyuncakta benzersiz, sıcak bir mimik oluşuyor.',
          'Oyuncakların giysileri çıkarılıp elde yıkanabiliyor. Doğal boyalı pudra, adaçayı ve yulaf tonları bebek odalarında sakin bir atmosfer kuruyor.',
        ],
        photoLayout: 'wide',
        photos: [
          {
            src: IMAGES.detailAmigurumi,
            caption: 'Organik pamuk sık iğne doku ve pamuk iplikle işlenmiş güvenli yüz detayı.',
          },
        ],
      },
      {
        heading: 'Örgüden Keten Keseye: Hediye Olarak Yolculuk',
        paragraphs: [
          'Tamamlanan oyuncaklar plastik ambalajlara değil, yeniden kullanılabilen ham bez keselere yerleştiriliyor. Aileler dilerse bez bebeğin yakasına veya battaniyenin köşesine bebeğin adını işleterek ömürlük bir çocukluk hatırası oluşturabiliyor.',
        ],
        quote: {
          text: 'Çocuğun dünyasına giren ilk dokular doğal olduğunda, oyun daha sakin ve hayal gücü daha özgür olur.',
          attribution: "Aylin Yılmaz · Aylin'in Örgü Dünyası",
        },
        photoLayout: 'diptych',
        photos: [
          {
            src: IMAGES.babyBezBebek,
            caption: 'Gül kurusu keten elbiseli el dikimi bez bebek.',
          },
          {
            src: IMAGES.babyTavsanKuzu,
            caption: 'Organik pamuk tavşan ve kuzu uyku arkadaşları.',
          },
        ],
      },
    ],
    workshopGallery: [
      { src: IMAGES.portraitAylin, caption: 'Aylin Yılmaz atölyesinde renk ve iplik seçimi' },
      { src: IMAGES.knitBabyBlanket, caption: 'Nefes alan el örgüsü bebek battaniyesi' },
      { src: IMAGES.babyHirkaBere, caption: 'Saç örgülü bebek hırka, bere ve patik takımı' },
    ],
    featuredStoreId: 'store-bozcaada',
    featuredArtisanName: 'Aylin Yılmaz',
    relatedProductIds: ['prod-bebek-1', 'prod-bebek-6', 'prod-bebek-3'],
    relatedStorySlugs: [
      'ceviz-agacinin-sabir-gunlugu',
      'annemden-kalan-ilmek',
      'nikah-keselerinde-yasayan-hatiralar',
    ],
  },
  {
    id: 'story-4',
    slug: 'anadolunun-el-emegi',
    kicker: "Anadolu'nun El Sanatları · Muğla, Milas & Avanos",
    title: "Anadolu'nun El Emeği: Kök Boyadan Kara Tezgâha Yaşayan Bölgesel Miras",
    spot: 'Ege’nin zeytin ağacından Kapadokya’nın kırmızı kiline, Muğla’nın kara tezgâhlarından Ankara’nın ipek oyasına uzanan yaşayan bir zanaat haritası.',
    excerpt:
      'Her bölgenin kendi toprağından ve bitkisinden beslenen geleneksel üretim teknikleri, bugün Türkiye’nin dört bir yanındaki bağımsız atölyelerde yaşamaya devam ediyor.',
    author: 'Kerem Soylu',
    authorRole: 'Belgesel & Zanaat Yazarı',
    readTime: '7 dk okuma',
    date: '9 Aralık 2026',
    location: 'Muğla · Nevşehir · Ankara',
    image: IMAGES.galleryArt,
    coverCaption:
      'Kök boya ipliklerle dokunmuş geleneksel Anadolu tekstil kompozisyonu ve doğal boya paleti.',
    category: "Anadolu'nun El Sanatları",
    isEditorPick: true,
    popularityRank: 2,
    pullQuote:
      'Bir yörenin el sanatı aslında o coğrafyanın toprağı, ağacı, suyu ve ikliminin insan eliyle konuşmasıdır.',
    pullQuoteAuthor: 'Zehra Aksoy · Muğla Keten & Makrome Yaşam Evi',
    bodyParagraphs: [
      'Anadolu’da zanaat hiçbir zaman coğrafyadan bağımsız olmamıştır. Avanos’ta Kızılırmak’ın alüvyonlu kili çömlek çarkına dönüşürken, Milas’ta budanan yaşlı zeytin dalları mutfak tezgâhlarına, Muğla’da ceviz kabuğu ve nar kabuğu dokuma ipliklerine rengini verir.',
      'ARASTA çatısı altında bir araya gelen atölyeler, bu yerel hafızayı müze vitrinlerine hapsetmeden günlük yaşamın parçası kılıyor.',
    ],
    sections: [
      {
        heading: 'Kök Boyanın Sabırlı Kimyası',
        paragraphs: [
          'Kök boya hazırlığı bir gün süren bir işlem değildir. Kökboya bitkisi, soğan kabuğu, papatya ve ceviz yaprağı mevsiminde toplanır, kurutulur ve bakır kazanlarda ağır ateşte kaynatılır. Aynı kazandan çıkan iki iplik bile suyun ısısına göre kendine özgü sıcak bir ton alır.',
          'Bu yüzden el dokuması bir kilim ya da ham ipek örtü, güneş ışığı değiştikçe odanın içinde gün boyu farklı bir sıcaklık verir.',
        ],
        photoLayout: 'wide',
        photos: [
          {
            src: IMAGES.evYasam,
            caption: 'Doğal el dokuması keten masa örtüsü, hasır sepet ve elde şekillenmiş seramikler.',
          },
        ],
      },
      {
        heading: 'Yerel Üreticiyi Doğrudan Desteklemek',
        paragraphs: [
          'Yöresel el sanatlarının yaşayabilmesi için genç kuşakların bu işten geçimini sağlayabilmesi şart. Doğrudan üretici mağazaları, Anadolu’nun küçük ilçelerindeki atölyeleri büyük şehirlerdeki evlerle aracısız buluşturuyor.',
        ],
        quote: {
          text: 'Çarkın başında toprağa şekil verirken dedemin sesini duyarım; ama yaptığım kâse bugün genç bir ailenin kahvaltı sofrasında yaşıyor.',
          attribution: 'Halil İbrahim Kaya · Avanos Toprak Evi',
        },
        photoLayout: 'diptych',
        photos: [
          {
            src: IMAGES.ceramicGlass,
            caption: 'Avanos odun fırınından çıkan meşe külü sırlı stoneware formlar.',
          },
          {
            src: IMAGES.oliveWoodServing,
            caption: 'Milas zeytin ağacından elde oyulmuş sunum tahtası ve kâseler.',
          },
        ],
      },
    ],
    workshopGallery: [
      { src: IMAGES.heroAtelier, caption: 'Avanos atölyesinde seramik kurutma rafları' },
      { src: IMAGES.bagShawl, caption: 'El dokuması keten ve bitkisel deri çanta' },
      { src: IMAGES.woodLeather, caption: 'Doğal ahşap ve el işçiliği günlük eşyalar' },
    ],
    featuredStoreId: 'store-mugla-yasam',
    featuredArtisanName: 'Zehra Aksoy',
    relatedProductIds: ['prod-geleneksel-1', 'prod-seramik-1', 'prod-ahsap-3'],
    relatedStorySlugs: [
      'igne-ucunda-bir-omur',
      'modern-sofralarda-el-dokumasi',
      'odun-firininda-yeni-kusak',
    ],
  },
  {
    id: 'story-5',
    slug: 'ceviz-agacinin-sabir-gunlugu',
    kicker: 'Atölyeden Notlar · Milas, Muğla',
    title: 'Ceviz Ağacının Sabır Günlüğü: Dört Yıl Gölgede Bekleyen Kütükten Sofraya',
    spot: 'Milas’taki marangozhanesinde talaş kokusu arasında çalışan Mehmet Usta, iyi bir ahşap ürünün sırrının makinede değil, ağacı dinlemekte gizli olduğunu anlatıyor.',
    excerpt:
      'Gölge kurutma, kırlangıç kuyruğu geçme, balmumu cila ve gıdaya uygun doğal yağlarla yaşayan ahşap mutfak ve oyuncak üretimi.',
    author: 'Arda Özkan',
    authorRole: 'Zanaat & Tasarım Muhabiri',
    readTime: '6 dk okuma',
    date: '6 Aralık 2026',
    location: 'Milas, Muğla',
    image: IMAGES.detailWoodLatheCarving,
    coverCaption:
      'Mehmet Usta’nın Milas atölyesinde el ıskarpelasıyla şekil alan masif Anadolu cevizi ve talaş dokusu.',
    category: 'Atölyeden Notlar',
    popularityRank: 5,
    pullQuote:
      'Ağacı kuruturken acele ederseniz o da evinizde çatlayarak size acele ettiğinizi hatırlatır. İyi ahşap sabır ister.',
    pullQuoteAuthor: 'Mehmet Demirci · Mehmet Usta Ahşap Atölyesi',
    bodyParagraphs: [
      'Mehmet Demirci’nin atölyesine adım attığınızda ilk dikkatinizi çeken şey makineler değil, duvar boyunca yıllara göre etiketlenmiş ceviz, kayın ve zeytin kalasları oluyor. Üzerlerinde tebeşirle yazılmış tarihler: 2022, 2023, 2024...',
      '“Bu kütüklerin hiçbiri fırında zorla kurutulmadı” diyor Mehmet Usta. “Gölgede, kendi havasında dinlendi. Çünkü ağacın damarı ancak yavaş kuruduğunda huzurlu kalır.”',
    ],
    sections: [
      {
        heading: 'Çivisiz Geçmeler ve Doğal Balmumu Koruma',
        paragraphs: [
          'Atölyede üretilen kesme tahtaları, havanlar, duvar rafları ve masif giriş banklarında sentetik vernik ya da kimyasal yapıştırıcı kullanılmıyor. Kırlangıç kuyruğu ahşap geçmelerle sağlamlaştırılan eklemler, soğuk sıkım zeytinyağı ve yerel arı balmumu karışımıyla besleniyor.',
          'Ahşap oyuncaklar ise kayın ve cevizden kesilip tüm kenarları elle yuvarlatılarak çocukların eline kıymık batmayacak pürüzsüzlüğe getiriliyor.',
        ],
        photoLayout: 'diptych',
        photos: [
          {
            src: IMAGES.detailWoodGrainJoinery,
            caption: 'Masif cevizde geleneksel kırlangıç geçme ve el zımparası detayı.',
          },
          {
            src: IMAGES.woodenToysCollection,
            caption: 'Doğal kayın ve cevizden oyulmuş boyasız ahşap tren ve hayvan figürleri.',
          },
        ],
      },
      {
        heading: 'Yıllandıkça Güzelleşen Eşyalar',
        paragraphs: [
          'Mehmet Usta’ya göre bir mutfak tahtası ya da ahşap servis tepsisi kullanıldıkça eskimez, aksine evin hatırasıyla patina kazanır. Altı ayda bir birkaç damla doğal yağ sürüldüğünde on yıllar boyunca ilk günkü sıcaklığını korur.',
        ],
        quote: {
          text: 'Atıp yenisini alacağınız değil, çocuğunuza bırakacağınız eşyalar yapmak için bu tezgâhın başındayız.',
          attribution: 'Mehmet Demirci · Milas',
        },
        photoLayout: 'wide',
        photos: [
          {
            src: IMAGES.walnutBenchFurniture,
            caption: 'Yekpare Anadolu cevizinden elde işlenmiş giriş bankı ve tornalı yan sehpa.',
          },
        ],
      },
    ],
    workshopGallery: [
      { src: IMAGES.woodMutfakHavan, caption: 'El oyması masif ceviz havan ve spatula seti' },
      { src: IMAGES.woodIsimliTepsi, caption: 'İsim kazımalı ceviz servis tepsisi' },
      { src: IMAGES.woodKahveKitap, caption: 'Zeytin ağacı kahve sunum tahtası' },
    ],
    featuredStoreId: 'store-milas-ahsap',
    featuredArtisanName: 'Mehmet Demirci',
    relatedProductIds: ['prod-ahsap-3', 'prod-ahsap-5', 'prod-ahsap-6'],
    relatedStorySlugs: [
      'bir-oyuncagin-hikayesi',
      'anadolunun-el-emegi',
      'odun-firininda-yeni-kusak',
    ],
  },
  {
    id: 'story-6',
    slug: 'modern-sofralarda-el-dokumasi',
    kicker: 'Gelenek ve Modern Yaşam · Muğla',
    title: 'Modern Sofralarda El Dokuması: Keten, Hasır ve Sade Yaşam Estetiği',
    spot: 'Yıkandıkça yumuşayan el dokuması keten örtüler, hasır ekmeklikler ve benekli seramikler şehir dairelerinde nasıl sıcak bir ritüel yaratıyor?',
    excerpt:
      'Kara tezgâh dokumalarının minimalist yaşam alanlarıyla kurduğu doğal uyum ve uzun ömürlü ev tekstili seçimi üzerine notlar.',
    author: 'Ece Vardar',
    authorRole: 'Editör & Röportaj',
    readTime: '5 dk okuma',
    date: '3 Aralık 2026',
    location: 'Muğla',
    image: IMAGES.wickerCeramicTable,
    coverCaption:
      'Örgü hasır ekmeklik, el dokuması keten örtü ve benekli taş seramiklerle kurulmuş gün ışığı sofrası.',
    category: 'Gelenek ve Modern Yaşam',
    popularityRank: 6,
    pullQuote:
      'Gerçek el dokuması kumaşın hafif düzensizliği, eve makine ürünlerinin asla veremeyeceği samimi bir nefes katar.',
    pullQuoteAuthor: 'Zehra Aksoy · Muğla Keten & Makrome Yaşam Evi',
    bodyParagraphs: [
      'Modern şehir yaşamında evlerimiz sadeleştikçe, dokunduğumuz az sayıdaki eşyanın kalitesi çok daha görünür hâle geliyor. Sentetik karışımlı, çabuk yıpranan örtüler yerine doğal keten ve pamuk dokumalar yeniden sofraların başköşesine dönüyor.',
      'Muğla’da Zehra Aksoy’un kurduğu Yaşam Evi, geleneksel kara tezgâh dokumasını günlük kullanıma uygun ölçüler, yıkanabilir dokular ve zamansız toprak renkleriyle buluşturuyor.',
    ],
    sections: [
      {
        heading: 'Ütüsüz Güzellik ve Yıllanan Keten',
        paragraphs: [
          'El dokuması ketenin en sevilen tarafı, kusursuz ütü gerektirmeyen doğal kırışık dökümüdür. İlk yıkamadan sonra lifleri gevşer, dokusu yumuşar ve her misafir sofrasında biraz daha karakter kazanır.',
          'Aynı tezgâhlardan çıkan kalın keten kumaşlar, bitkisel tabaklanmış saraç derisi saplarla birleşerek yıllarca taşınabilen günlük omuz çantalarına da dönüşüyor.',
        ],
        photoLayout: 'diptych',
        photos: [
          {
            src: IMAGES.bagShawl,
            caption: 'El dokuması keten ve bitkisel deri saplı günlük tote çanta.',
          },
          {
            src: IMAGES.detailToteLeather,
            caption: 'Elde dikilmiş saraç dikişi ve kalın dokuma keten detay çekimi.',
          },
        ],
      },
      {
        heading: 'Az Eşya, Çok Hikâye',
        paragraphs: [
          'Sofrada tek bir el dokuması örtü, hasır bir ekmeklik ve zeytin ağacından bir sunum tahtası bir araya geldiğinde abartılı süslemelere hiç gerek kalmıyor. Malzemenin kendi dokusu zaten bütün sıcaklığı taşıyor.',
        ],
        quote: {
          text: 'Evimizi güzelleştiren şey eşyaların çokluğu değil; her birinin arkasında tanıdığımız bir ustanın emeğinin bulunmasıdır.',
          attribution: 'Zehra Aksoy · Muğla',
        },
      },
    ],
    workshopGallery: [
      { src: IMAGES.evYasam, caption: 'Keten masa örtüsü ve seramik uyumu' },
      { src: IMAGES.wickerCeramicTable, caption: 'Hasır örgü ekmeklik ve günlük sofra' },
      { src: IMAGES.macrameKanavice, caption: 'Doğal pamuk makrome ve keten yastıklar' },
    ],
    featuredStoreId: 'store-mugla-yasam',
    featuredArtisanName: 'Zehra Aksoy',
    relatedProductIds: ['prod-ev-1', 'prod-ev-2', 'prod-moda-1'],
    relatedStorySlugs: [
      'anadolunun-el-emegi',
      'igne-ucunda-bir-omur',
      'ceviz-agacinin-sabir-gunlugu',
    ],
  },
  {
    id: 'story-7',
    slug: 'nikah-keselerinde-yasayan-hatiralar',
    kicker: 'Malzeme ve Teknikler · Alaçatı, İzmir',
    title: 'Nikâh Keselerinde Yaşayan Hatıralar: Tek Kullanımlıktan Ömürlük Armağanlara',
    spot: 'Düğün, nişan, kına ve bebek mevlidi davetlerinde misafirlerin çekmecesinde unutulmayan, doğal lavanta, müslin ve el nakışıyla hazırlanan kalıcı hediyelikler.',
    excerpt:
      'Alaçatı’daki atölyesinde çiftlerle birebir tasarım çalışan Zeynep Karaca’nın toplu ve kişiye özel davet hazırlıklarının perde arkası.',
    author: 'Selma Karahan',
    authorRole: 'Kültür & Üretim Yazarı',
    readTime: '5 dk okuma',
    date: '30 Kasım 2026',
    location: 'Alaçatı, İzmir',
    image: IMAGES.lavenderWeddingFavors,
    coverCaption:
      'Doğal keten kese, Ege lavantası, ipek kurdele ve balmumu mühürle hazırlanmış nikâh hediyelikleri.',
    category: 'Malzeme ve Teknikler',
    popularityRank: 7,
    pullQuote:
      'En mutlu gününüzden misafirlerinize kalan küçük bir kese, kokusuyla ve dokusuyla yıllar sonra bile o akşamı hatırlatmalı.',
    pullQuoteAuthor: "Zeynep Karaca · Zeynep'in Hatıra Atölyesi",
    bodyParagraphs: [
      'Çoğu davet hediyeliği tören bittikten birkaç gün sonra bir kenarda unutulur. Zeynep Karaca, Alaçatı’daki atölyesini kurarken tam da bu israfı sona erdirmek istedi: Misafirlerin gerçekten kullanacağı, saklayacağı ve dokunduğunda özeni hissedeceği hediyelikler.',
      'Kurutulmuş Isparta ve Ege lavantası, soğuk işlem zeytinyağı sabunları, ham pamuk müslin keseler ve el yapımı pamuk kâğıt üzerine basılmış balmumu mühürlü davetiyeler bu anlayışın ürünü.',
    ],
    sections: [
      {
        heading: 'Ellilik ve Yüzlük Toplu Siparişlerde Tek Tek El Özeni',
        paragraphs: [
          'Toplu sipariş çoğu zaman standartlaşma anlamına gelir; ancak Zeynep’in Hatıra Atölyesi’nde her elli ya da yüz elli adetlik paket önce çiftin renk paletine göre tek bir numune olarak hazırlanır.',
          'İsim kartları pamuk kâğıda basılır, kurdele uçları elde yakılarak sabitlenir ve her kese tek tek tartılarak lavanta dolumu yapılır.',
        ],
        photoLayout: 'diptych',
        photos: [
          {
            src: IMAGES.detailWeddingRibbonWax,
            caption: 'El dökümü balmumu mühür ve ipek kurdele bağlama aşaması.',
          },
          {
            src: IMAGES.detailNikah,
            caption: 'Toplu gönderim öncesi özenle kutulanan nikâh ve mevlid keseleri.',
          },
        ],
      },
      {
        heading: 'Kına, Nişan ve Bebek Mevlidinde Bütünlüklü Dil',
        paragraphs: [
          'Pirinç ve cam nişan yüzük kutuları, kadife kına keseleri ve dantelli bebek mevlidi takımları aynı sakin renk dilinde tasarlandığında, ailelerin en özel fotoğraflarına zamansız bir zarafet eşlik ediyor.',
        ],
        quote: {
          text: 'Düğün telaşının içinde bir çiftin içini rahatlatan en önemli şey, hediyeliklerin zamanında ve söz verilen özenle kapıya ulaşmasıdır.',
          attribution: "Zeynep Karaca · Alaçatı",
        },
      },
    ],
    workshopGallery: [
      { src: IMAGES.portraitKaraca, caption: 'Zeynep Karaca atölyede kurdele ve kâğıt eşleştirirken' },
      { src: IMAGES.wedYuzukKutusu, caption: 'Pirinç ve cam geometrik nişan yüzük kutusu' },
      { src: IMAGES.wedDavetiyeMuhur, caption: 'Pamuk kâğıt balmumu mühürlü davetiye seti' },
    ],
    featuredStoreId: 'store-alacati',
    featuredArtisanName: 'Zeynep Karaca',
    relatedProductIds: ['prod-dugun-3', 'prod-dugun-5', 'prod-dugun-7'],
    relatedStorySlugs: [
      'annemden-kalan-ilmek',
      'bir-oyuncagin-hikayesi',
      'igne-ucunda-bir-omur',
    ],
  },
  {
    id: 'story-8',
    slug: 'odun-firininda-yeni-kusak',
    kicker: 'Genç Ustalar · Avanos & İstanbul',
    title: 'Odun Fırınında Yeni Kuşak: Geleneği Kendi Çizgisiyle Yorumlayan Genç Zanaatkârlar',
    spot: 'Çıraklıkla öğrendikleri bin yıllık seramik çarkını ve sadekarlık çekicini çağdaş tasarım eğitimiyle birleştiren genç ustaların atölyelerine konuk olduk.',
    excerpt:
      'Yetmiş iki saat süren odun fırını nöbetlerinden çekiç dövme takı tezgâhlarına, zanaatı geleceğe taşıyan yeni nesil üreticiler.',
    author: 'Kerem Soylu',
    authorRole: 'Belgesel & Zanaat Yazarı',
    readTime: '6 dk okuma',
    date: '25 Kasım 2026',
    location: 'Avanos, Nevşehir & İstanbul',
    image: IMAGES.heroAtelier,
    coverCaption:
      'Avanos Toprak Evi’nde fırın öncesi kurutulan el yapımı stoneware kâse ve karaflar.',
    category: 'Genç Ustalar',
    popularityRank: 8,
    pullQuote:
      'Geleneksel zanaat geçmişi kopyalamak değil, ustanın disiplinini bugünün ihtiyacına ve estetiğine tercüme etmektir.',
    pullQuoteAuthor: 'Halil İbrahim Kaya · Avanos Toprak Evi',
    bodyParagraphs: [
      'Uzun süre gençlerin el sanatlarından uzaklaştığı konuşuldu. Oysa bugün Avanos’un taş atölyelerinde ve Nuruosmaniye’nin üst kat tezgâhlarında bambaşka bir hareketlilik var: geleneksel ustalığı bilinçli olarak seçen, dijital dünyada kendi hikâyesini anlatan genç bir kuşak.',
      'Halil İbrahim Kaya’nın meşe külü sırlı stoneware kapları ile Selim Çakıroğlu’nun el dövmesi takı ve ceviz anı kutuları bu yeni dönemin en güçlü örneklerinden.',
    ],
    sections: [
      {
        heading: 'Yetmiş İki Saatlik Ateş Nöbeti',
        paragraphs: [
          'Odun fırınında pişirim bir sabır ve ekip işidir. Meşe odununun külü yüksek ısıda kilin yüzeyine kendiliğinden konar ve her kâsede yalnızca o pişirime özgü doğal bir sır dokusu bırakır. Hiçbir iki parça birbirinin birebir aynısı çıkmaz.',
          'Genç ustalar bu tekilliği kusur değil, el emeğinin imzası olarak benimsiyor ve üretim süreçlerini şeffaf biçimde alıcılarla paylaşıyor.',
        ],
        photoLayout: 'diptych',
        photos: [
          {
            src: IMAGES.ceramicGlass,
            caption: 'Meşe külü sırlı stoneware kâse ve el yapımı sofra karafı.',
          },
          {
            src: IMAGES.jewelryGold,
            caption: 'Çekiç dövme işçilikle biçimlendirilmiş zamansız sadekar tasarımları.',
          },
        ],
      },
      {
        heading: 'Usta-Çırak Bağı Dijital Çağda Nasıl Yaşıyor?',
        paragraphs: [
          'Yeni nesil zanaatkârlar hem eski ustalardan teknik disiplin öğrenmeye devam ediyor hem de atölye videoları, malzeme notları ve söyleşilerle meraklılara bu kapıyı açık tutuyor.',
        ],
        quote: {
          text: 'Çekiç darbesinin ritmi beş yüz yıl önce de aynıydı, bugün de aynı. Değişen tek şey bu emeğin artık dünyanın her yerindeki evlere doğrudan ulaşabilmesi.',
          attribution: 'Selim Çakıroğlu · Nuruosmaniye Sadekar & Hediye Atölyesi',
        },
      },
    ],
    workshopGallery: [
      { src: IMAGES.masterPortrait, caption: 'Tezgâh başında form ve ölçü kontrolü' },
      { src: IMAGES.ozelHediyeler, caption: 'İsme özel ceviz kutulu anı ve balmumu mum seti' },
      { src: IMAGES.portraitTarik, caption: 'Atölyede yeni sezon numune değerlendirmesi' },
    ],
    featuredStoreId: 'store-avanos',
    featuredArtisanName: 'Halil İbrahim Kaya',
    relatedProductIds: ['prod-seramik-1', 'prod-moda-2', 'prod-hediye-1'],
    relatedStorySlugs: [
      'anadolunun-el-emegi',
      'ceviz-agacinin-sabir-gunlugu',
      'igne-ucunda-bir-omur',
    ],
  },
];

export const CRAFT_LEARNING_LEVEL_INFO: ReadonlyArray<{
  level: CraftLearningLevel;
  shortTag: string;
  description: string;
}> = [
  {
    level: 'Meraklı ve Acemi',
    shortTag: 'Başlangıç Temelleri',
    description:
      'El emeği dünyasıyla ilk kez tanışanlar için temel araçlar, düğümler ve malzeme okuma rehberleri.',
  },
  {
    level: 'Çırak',
    shortTag: 'Atölye Alışkanlığı',
    description:
      'Örgü, dokuma ve nakışta ilmek düzeni, el dengesi ve başlangıç projelerini kurma adımları.',
  },
  {
    level: 'Kalfa',
    shortTag: 'Teknik Derinlik',
    description:
      'Malzeme davranışını tanıyan, dikiş, yüzey kalitesi ve form tutarlılığını geliştiren uygulamalar.',
  },
  {
    level: 'Usta',
    shortTag: 'Geleneksel Ustalık',
    description:
      'Çivisiz geçme, soğuk dövme sadekarlık ve yüksek derece işçilik üzerine ileri seviye paylaşımlar.',
  },
];

export const CRAFT_LEARNING_CATEGORIES: readonly CraftLearningCategory[] = [
  'İğne Oyası ve Dantel',
  'Dokuma ve Tekstil',
  'Seramik ve Çini',
  'Ahşap İşçiliği',
  'Takı Tasarımı',
  'Amigurumi ve Örgü',
  'Deri İşçiliği',
  'Geleneksel Süsleme Teknikleri',
];

export const CRAFT_LEARNING_ITEMS: CraftLearningItem[] = [
  {
    id: 'learn-1',
    slug: 'igne-oyasinda-ilk-zurafa-ve-iplik-germe',
    title: 'İğne Oyasının Temeli: İpek İplik Bükümü ve İlk Zürafa Düğümü',
    summary:
      'İğne oyasına yeni başlayanlar için doğal ipek ipliği düğümlenmeden hazırlama, doğru iğne seçimi ve eşit aralıklı temel zürafa tekniği.',
    level: 'Meraklı ve Acemi',
    format: 'Adım Adım Üretim Rehberi',
    duration: '12 dk rehber',
    craftArea: 'İğne Oyası ve Dantel',
    masterName: 'Nigar Çetin',
    masterRole: "Nigar'ın El İşleri Kurucusu · 24 Yıllık Usta",
    storeId: 'store-nallihan',
    city: 'Nallıhan, Ankara',
    coverImage: IMAGES.detailIgneOyasi,
    prerequisites: [
      'Önceden oya deneyimi gerekmez; iğne tutma ve basit düğüm ilgisi yeterlidir.',
      'Gün ışığı alan sakin bir çalışma masası ve ham keten deneme kumaşı önerilir.',
    ],
    introParagraphs: [
      'İğne oyasında en güzel çiçek motifleri bile, alttaki zürafa sırası düzgün kurulmadığında formunu kaybeder. Nigar Usta bu rehberde yeni başlayanların ilk gün sık yaptığı gerginlik hatalarını sade adımlarla gösteriyor.',
    ],
    quote:
      'İpliği zorlamadan, bileğinizi kasmadan attığınız ilk on düzgün düğüm bütün oyayı kolaylaştırır.',
    toolsAndMaterials: [
      'Doğal bükümlü 4 kat ipek oya ipliği',
      'İnce gözlü 24 numara dikiş/oya iğnesi',
      'Ham yıkanmış keten kenar parçası',
      'Küçük uçlu nakış makası',
    ],
    steps: [
      {
        stepNumber: '01',
        title: 'İpliği Nemlendirerek Esnetme',
        detail:
          'İpek iplik kesildikten sonra iki parmak arasında hafifçe düzeltilir; böylece düğüm sırasında kıvrılma önlenir.',
        duration: '2 dk',
      },
      {
        stepNumber: '02',
        title: 'Kumaş Kenarını Kıvırma',
        detail:
          'Ham keten kenarı 2 mm içe katlanarak iğne ucuyla sabit mesafe oluşturulur.',
        duration: '3 dk',
      },
      {
        stepNumber: '03',
        title: 'Çift Dolamalı Sabit Düğüm',
        detail:
          'İğne kumaştan geçirilir, iplik iğne altından iki kez dolanır ve dikey yönde nazikçe sıkılır.',
        duration: '4 dk',
      },
      {
        stepNumber: '04',
        title: 'Eşit Aralık Ritmi',
        detail:
          'Her düğüm arasında yaklaşık 2 mm boşluk bırakılarak çiçek yuvalarına sağlam zemin kurulur.',
        duration: '3 dk',
      },
    ],
    relatedProductIds: ['prod-kadin-1', 'prod-kadin-4', 'prod-kadin-3'],
  },
  {
    id: 'learn-2',
    slug: 'amigurumi-sihirli-halka-ve-guvenli-yuz-nakisi',
    title: 'Amigurumi Sihirli Halka, Sık İğne Sayımı ve Çocuk Dostu Yüz Nakışı',
    summary:
      'Organik pamuk iplikle boşluk bırakmadan sihirli halka kapatma ve plastik parça kullanmadan sıcak yüz ifadesi işleme rehberi.',
    level: 'Çırak',
    format: 'Adım Adım Üretim Rehberi',
    duration: '10 dk görsel rehber',
    craftArea: 'Amigurumi ve Örgü',
    masterName: 'Aylin Yılmaz',
    masterRole: "Aylin'in Örgü Dünyası · Bozcaada",
    storeId: 'store-bozcaada',
    city: 'Bozcaada, Çanakkale',
    coverImage: IMAGES.detailAmigurumi,
    prerequisites: [
      'Temel zincir çekme ve basit sık iğne ilmeğine aşinalık olması kolaylık sağlar.',
    ],
    introParagraphs: [
      'Bebek oyuncaklarında ilmek sıklığı, yıkama sonrasında elyafın dışarı çıkmaması için kritik önem taşır. Aylin Yılmaz, görsel adımlarda tığ numarası ile organik pamuk iplik kalınlığı arasındaki dengeyi anlatıyor.',
    ],
    quote:
      'İyi örülmüş bir amigurumi, avucunuzda sıktığınızda dolgun ama yumuşak bir denge verir.',
    toolsAndMaterials: [
      'GOTS sertifikalı %100 organik pamuk iplik',
      '2.25 mm bambu saplı tığ',
      'İlmek işaretleyici ve küt uçlu yün iğnesi',
      'Yıkanabilir doğal dolgu elyafı',
    ],
    steps: [
      {
        stepNumber: '01',
        title: 'Sihirli Halkada 6 Sık İğne Başlangıcı',
        detail:
          'İplik iki parmak etrafına sarılarak kilitlenir ve halka içine 6 eşit sık iğne örülür.',
        duration: '3 dk',
      },
      {
        stepNumber: '02',
        title: 'Çapraz İlmek (X) Tekniği',
        detail:
          'İpliği üstten alarak örülen çapraz sık iğne, dolgunun görünmesini engeller ve düzgün doku sağlar.',
        duration: '4 dk',
      },
      {
        stepNumber: '03',
        title: 'Pamuk İplikle Güvenli Göz ve Burun İşleme',
        detail:
          'Plastik göz yerine kahverengi pamuk iplikle iki katmanlı uyuyan göz ve burun nakışı yapılır.',
        duration: '3 dk',
      },
    ],
    relatedProductIds: ['prod-bebek-1', 'prod-bebek-7', 'prod-bebek-3'],
  },
  {
    id: 'learn-3',
    slug: 'ahsap-agac-secimi-ve-balmumu-bakim-rehberi',
    title: 'Zeytin, Ceviz ve Kayın: Gıdaya Uygun Ahşap Malzeme ve Araç Tanıtımı',
    summary:
      'Hangi ağaç mutfak tahtasına, hangisi çocuk oyuncağına uygundur? Iskarpela, rende ve doğal arı balmumu cila hazırlığı.',
    level: 'Kalfa',
    format: 'Malzeme ve Araç Tanıtımı',
    duration: '9 dk inceleme',
    craftArea: 'Ahşap İşçiliği',
    masterName: 'Mehmet Demirci',
    masterRole: 'Mehmet Usta Ahşap Atölyesi · Milas',
    storeId: 'store-milas-ahsap',
    city: 'Milas, Muğla',
    coverImage: IMAGES.detailWoodGrainJoinery,
    prerequisites: [
      'Temel el aleti güvenliği ve ahşap zımparalama bilgisi önerilir.',
    ],
    introParagraphs: [
      'Ahşap işçiliğinde doğru kesim kadar doğru ağaç türünü tanımak gerekir. Mehmet Usta, atölyesinde kullandığı üç temel yerli ağacın lif yapısını ve bakım kurallarını paylaşıyor.',
    ],
    quote:
      'Zeytin serttir ve su sever, kayın kıymıksızdır çocuk eline yakışır, ceviz ise yıllandıkça koyulaşır.',
    toolsAndMaterials: [
      '4 yıl gölge kurusu Anadolu cevizi ve zeytin kalası',
      'Kısa oyma ıskarpelası ve el rendesi',
      '120–400 kum arası el zımparası',
      'Soğuk sıkım zeytinyağı + doğal arı balmumu (4:1 oran)',
    ],
    steps: [
      {
        stepNumber: '01',
        title: 'Lif Yönünü Okuma',
        detail:
          'Planya ve zımpara her zaman damar yönünde uygulanır; ters lif çalışması yüzeyi pürüzlendirir.',
        duration: '3 dk',
      },
      {
        stepNumber: '02',
        title: 'Su ile Lif Kaldırma (Ön Zımpara)',
        detail:
          'İnce zımpara öncesi yüzey hafif nemlendirilip kurutulur; kabaran mikro lifler son zımparayla alınır.',
        duration: '3 dk',
      },
      {
        stepNumber: '03',
        title: 'Sıcak Balmumu Yağlama',
        detail:
          'Benmari usulü eritilen yağ-balmumu karışımı pamuk bezle liflere yedirilir ve 24 saat dinlendirilir.',
        duration: '3 dk',
      },
    ],
    relatedProductIds: ['prod-ahsap-3', 'prod-ahsap-6', 'prod-ahsap-9'],
  },
  {
    id: 'learn-4',
    slug: 'kirlagic-kuyrugu-gecme-ve-el-oymasi-teknigi',
    title: 'Çivisiz Kırlangıç Kuyruğu Geçme: Ahşapta Yüzyıllık Birleştirme Tekniği',
    summary:
      'Masif tepsi ve giriş banklarında metal vida kullanmadan sağlam köşe birleşimi kurmanın ustalık incelikleri.',
    level: 'Usta',
    format: 'Teknik Gösterim',
    duration: '14 dk teknik not',
    craftArea: 'Ahşap İşçiliği',
    masterName: 'Mehmet Demirci',
    masterRole: 'Mehmet Usta Ahşap Atölyesi · Milas',
    storeId: 'store-milas-ahsap',
    city: 'Milas, Muğla',
    coverImage: IMAGES.detailWoodLatheCarving,
    prerequisites: [
      'El testeresiyle düz kesim yapabilme ve ıskarpela bileyleme deneyimi gerektirir.',
    ],
    introParagraphs: [
      'Kırlangıç kuyruğu geçme, ahşabın mevsimsel nem değişimlerinde çalışmasına izin verirken yapıyı kilitleyen en güçlü geleneksel birleştirme tekniğidir.',
    ],
    quote:
      'İyi açılmış bir geçme çekiç darbesi istemez; el baskısıyla sessizce yerine oturur.',
    toolsAndMaterials: [
      'İnce dişli sırtlı testere (kırlangıç testeresi)',
      '1:8 açılı işaretleme şablonu ve çizici',
      'Keskin 6 mm ve 12 mm düz ıskarpela',
    ],
    steps: [
      {
        stepNumber: '01',
        title: 'Sert Ağaçta 1:8 Açı İşaretleme',
        detail:
          'Ceviz ve zeytin gibi sert ağaçlarda 1:8 eğim ideal çekme mukavemeti sağlar.',
        duration: '4 dk',
      },
      {
        stepNumber: '02',
        title: 'Kuyruk Kesimi ve İnce Iskarpela Temizliği',
        detail:
          'Çizginin tam içinden testere indirilir, taban çizgisi iki taraftan ıskarpela ile temizlenir.',
        duration: '6 dk',
      },
      {
        stepNumber: '03',
        title: 'Kuru Alıştırma Kontrolü',
        detail:
          'Tutkal öncesi kuru birleştirme yapılır; boşluksuz oturma sağlanınca doğal tutkal uygulanır.',
        duration: '4 dk',
      },
    ],
    relatedProductIds: ['prod-ahsap-2', 'prod-ahsap-4'],
  },
  {
    id: 'learn-5',
    slug: 'balmumu-muhur-ve-davetiye-kompozisyonu',
    title: 'El Yapımı Pamuk Kâğıt Üzerinde Balmumu Mühür ve Keten Kese Hazırlığı',
    summary:
      'Özel gün hediyeliklerinde kâğıt gramajı, kurutulmuş lavanta kokusunu koruma ve çatlamayan esnek mühür dökümü.',
    level: 'Meraklı ve Acemi',
    format: 'Usta Anlatımı',
    duration: '8 dk anlatım',
    craftArea: 'Geleneksel Süsleme Teknikleri',
    masterName: 'Zeynep Karaca',
    masterRole: "Zeynep'in Hatıra Atölyesi · Alaçatı",
    storeId: 'store-alacati',
    city: 'Alaçatı, İzmir',
    coverImage: IMAGES.detailWeddingRibbonWax,
    prerequisites: [
      'Ön bilgi gerektirmez; açık çalışma yüzeyi ve ısıya dayanıklı kaşık altlığı yeterlidir.',
    ],
    introParagraphs: [
      'Kendi nişan ya da aile daveti için küçük detaylar hazırlamak isteyen meraklılar için Zeynep Karaca, pürüzsüz balmumu mühür basmanın ve kurdele eşleştirmenin pratik püf noktalarını anlatıyor.',
    ],
    quote:
      'Mühür kaşığını fazla ısıtmamak, pirinç damgayı buzlu taş üzerinde soğutmak temiz baskının sırrıdır.',
    toolsAndMaterials: [
      'Esnek reçineli balmumu boncukları ve pirinç kaşık',
      '250 gr pamuklu el yapımı kâğıt',
      'Pirinç baş harf mührü ve soğutma mermeri',
      'Doğal ipek kurdele ve kurutulmuş lavanta',
    ],
    steps: [
      {
        stepNumber: '01',
        title: 'Balmumunu Kısık Alevde Eritme',
        detail:
          'Kabarcık oluşturmadan bal kıvamına gelen balmumu kaşıktan kâğıda dairesel dökülür.',
        duration: '2 dk',
      },
      {
        stepNumber: '02',
        title: 'Soğuk Pirinç Damga Baskısı',
        detail:
          '5 saniye bekledikten sonra damga dik açıyla basılır ve 15 saniye soğuması beklenir.',
        duration: '3 dk',
      },
      {
        stepNumber: '03',
        title: 'Lavanta Kesesi ile Bütünleme',
        detail:
          'İpek kurdele düğümünün üzerine yerleştirilen mühürlü kart, davetiyeyle renk bütünlüğü sağlar.',
        duration: '3 dk',
      },
    ],
    relatedProductIds: ['prod-dugun-3', 'prod-dugun-7', 'prod-dugun-6'],
  },
  {
    id: 'learn-6',
    slug: 'cirakliktan-kalfaliga-dokuma-tezgahi-deneyimi',
    title: 'Çıraklıktan Kalfalığa: Kara Tezgâhta İlk Keten Kumaşını Dokuyan Gençlerin Notları',
    summary:
      'Muğla’da çözgü kurmayı, mekik ritmini ve kök boya kazanını öğrenen genç çırak ve kalfaların 6 aylık atölye deneyimleri.',
    level: 'Çırak',
    format: 'Kalfa ve Çırak Deneyimi',
    duration: '7 dk okuma',
    craftArea: 'Dokuma ve Tekstil',
    masterName: 'Zehra Aksoy',
    masterRole: 'Muğla Keten & Makrome Yaşam Evi · Ula',
    storeId: 'store-mugla-yasam',
    city: 'Ula, Muğla',
    coverImage: IMAGES.evYasam,
    prerequisites: [
      'Dokuma iplik türlerini (pamuk/keten) tanımak faydalıdır; tezgâh başında eğitmen eşliği önerilir.',
    ],
    introParagraphs: [
      'Bir el dokuması tezgâhına ilk kez oturduğunuzda ayaklar pedala, eller mekiğe aynı anda alışmakta zorlanır. Muğla atölyesinde altı ayını tamamlayan iki kalfa, ilk hatalarından ilk masa örtüsünü kesene kadarki süreci paylaştı.',
    ],
    quote:
      'İlk hafta kenarlar hep dalgalı giderdi; üçüncü ayda mekiğin sesi artık müzik gibi düzenli çıkmaya başladı.',
    toolsAndMaterials: [
      'Ahşap kara tezgâh ve tarak mekanizması',
      'Doğal pamuk-keten çözgü ipliği',
      'El mekiği ve masura sarıcı',
    ],
    steps: [
      {
        stepNumber: '01',
        title: 'Çözgü İpliklerini Tek Tek Geçirme',
        detail:
          'Dokumaya başlamadan önce yüzlerce iplik sabırla tarak dişlerinden geçirilir.',
        duration: '3 dk',
      },
      {
        stepNumber: '02',
        title: 'Kenar Dengesini Koruma',
        detail:
          'Atkı ipliğini ne çok sıkı ne çok gevşek bırakarak düz kumaş kenarı elde edilir.',
        duration: '2 dk',
      },
      {
        stepNumber: '03',
        title: 'İlk Yıkama ve Dokunun Oturması',
        detail:
          'Tezgâhtan inen kumaş ılık suda dinlendirilerek doğal dökümüne kavuşur.',
        duration: '2 dk',
      },
    ],
    relatedProductIds: ['prod-ev-1', 'prod-geleneksel-1'],
  },
  {
    id: 'learn-7',
    slug: 'odun-firini-ve-tasarim-soylesisi',
    title: 'Usta Söyleşisi: Geleneksel Çömlekçilikte Doğal Kül Sırı ve Çağdaş Formlar',
    summary:
      'Avanos’ta üçüncü kuşak çömlekçi Halil İbrahim Kaya ile çamur hazırlığı, tornada cidar dengesi ve odun fırını kültürü üzerine söyleşi.',
    level: 'Kalfa',
    format: 'Söyleşi',
    duration: '10 dk söyleşi',
    craftArea: 'Seramik ve Çini',
    masterName: 'Halil İbrahim Kaya',
    masterRole: 'Avanos Toprak Evi · Nevşehir',
    storeId: 'store-avanos',
    city: 'Avanos, Nevşehir',
    coverImage: IMAGES.ceramicGlass,
    prerequisites: [
      'Kil yoğurma ve çark merkezleme mantığına temel düzeyde aşinalık önerilir.',
    ],
    introParagraphs: [
      'Bu söyleşide çömlek çarkında merkezlemenin neden sabırla ilgili olduğunu, meşe külü sırının neden hiçbir fabrika boyasıyla taklit edilemediğini ve genç meraklıların kille nasıl tanışabileceğini konuştuk.',
    ],
    quote:
      'Çamur sizin acele ettiğinizi anında hisseder; önce nefesinizi, sonra ellerinizi merkezlemeniz gerekir.',
    toolsAndMaterials: [
      'Yıkanmış ve yoğrulmuş Avanos stoneware kili',
      'Ayak veya elektrikli çömlek tornası',
      'Ahşap şekillendirme kaşıkları ve doğal sünger',
    ],
    steps: [
      {
        stepNumber: '01',
        title: 'Çamuru Hava Kabarcığından Arındırma',
        detail:
          'Spiral yoğurma tekniğiyle fırında çatlamaya yol açabilecek hava boşlukları çıkarılır.',
        duration: '3 dk',
      },
      {
        stepNumber: '02',
        title: 'Tornada Merkezleme ve Yükseltme',
        detail:
          'Avuç tabanıyla sabit baskı uygulanarak çamur eksene alınır ve eşit et kalınlığıyla duvar yükseltilir.',
        duration: '4 dk',
      },
      {
        stepNumber: '03',
        title: 'Bisküvi ve Meşe Külü Sırlı Pişirim',
        detail:
          '950°C bisküvi pişirimi sonrası doğal kül sırı uygulanarak 1240°C odun fırınında tamamlanır.',
        duration: '3 dk',
      },
    ],
    relatedProductIds: ['prod-seramik-1', 'prod-ev-2'],
  },
  {
    id: 'learn-8',
    slug: 'orste-soguk-dovme-sadekarlik-ve-yuzuk-doku',
    title: 'Kapalıçarşı Örste Soğuk Dövme: Çekiç İzli Yüzük ve Manşet İşçiliği',
    summary:
      'Nuruosmaniye hanında kalıp döküm olmadan çelik örs üzerinde metal dövme, ergonomi ve mat satin cila aşamaları.',
    level: 'Usta',
    format: 'Teknik Gösterim',
    duration: '11 dk teknik rehber',
    craftArea: 'Takı Tasarımı',
    masterName: 'Selim Çakıroğlu',
    masterRole: 'Nuruosmaniye Sadekar & Hediye Atölyesi · 29 Yıllık Usta',
    storeId: 'store-kapalicarsi',
    city: 'Fatih, İstanbul',
    coverImage: IMAGES.jewelryGold,
    prerequisites: [
      'Kuyumcu kıl testeresi kullanımı, tavlama güvenliği ve temel metal tesviye bilgisi gerektirir.',
    ],
    introParagraphs: [
      'Soğuk dövme sadekarlıkta hiçbir iki yüzük birbirinin tıpatıp aynısı olmaz. Selim Usta, metali kırmadan çekiç iziyle ışık kırılımı oluşturmanın ve yüzük içini günlük konfora göre yuvarlamanın inceliklerini paylaşıyor.',
    ],
    quote: 'Çekiç her vurduğunda metal biraz daha karakter ve hafıza kazanır.',
    toolsAndMaterials: [
      'Çelik yüzük malafası ve sadekar örsü',
      'Yuvarlak başlı hafif dövme çekici',
      'Tavlama şaloması ve 800–2000 kum zımpara çubukları',
    ],
    steps: [
      {
        stepNumber: '01',
        title: 'Metali Yumuşatma (Tavlama)',
        detail:
          'Dövme öncesi metal kontrollü tavlanarak kristal gerilimi alınır ve çatlama riski ortadan kaldırılır.',
        duration: '3 dk',
      },
      {
        stepNumber: '02',
        title: 'Malafa Üzerinde Ritimli Çekiç Doku',
        detail:
          'Küçük ve eşit aralıklı vuruşlarla yüzeyde doğal facet dokular oluşturulur.',
        duration: '5 dk',
      },
      {
        stepNumber: '03',
        title: 'İç Konfor Yuvarlama ve Mat Satin Son İşlem',
        detail:
          'Parmak temas yüzeyi taşlanıp parlatılırken dış dokudaki mat saten kontrast korunur.',
        duration: '3 dk',
      },
    ],
    relatedProductIds: ['prod-moda-2', 'prod-hediye-1'],
  },
  {
    id: 'learn-9',
    slug: 'sarac-dikisi-ve-keten-deri-canta-birlestirme',
    title: 'Bitkisel Tabaklanmış Deride Çift İğne Saraç Dikişi ve Keten Birleşimi',
    summary:
      'Makine dikişinden farklı olarak ilmeği çözülmeyen geleneksel saraç dikişi ile el dokuması keten gövdeye deri sap montajı.',
    level: 'Kalfa',
    format: 'Malzeme ve Araç Tanıtımı',
    duration: '9 dk rehber',
    craftArea: 'Deri İşçiliği',
    masterName: 'Zehra Aksoy',
    masterRole: 'Muğla Keten & Makrome Yaşam Evi · Ula',
    storeId: 'store-mugla-yasam',
    city: 'Ula, Muğla',
    coverImage: IMAGES.detailToteLeather,
    prerequisites: [
      'Biz (delici) veya çatal zımba ile düzgün hat açma alıştırması önerilir.',
    ],
    introParagraphs: [
      'El yapımı bir çantada yükü taşıyan kısım dikiş noktalarıdır. Bitkisel tabaklanmış vaketa deri ve kalın dokuma ketenin nasıl aynı gerilimle dikildiğini inceliyoruz.',
    ],
    quote:
      'Saraç dikişinde bir tel kopsa bile düğüm kilitli olduğu için geri kalan tüm dikişler yerinden oynamaz.',
    toolsAndMaterials: [
      'Bitkisel tabaklanmış 2.4 mm sığır derisi şerit',
      'Balmumlu 0.8 mm keten ip ve iki adet küt uçlu saraç iğnesi',
      'Deri kenar perdah tahtası ve el biz aleti',
    ],
    steps: [
      {
        stepNumber: '01',
        title: 'Eşit Aralıklı Delik Kanalı Açma',
        detail:
          'Kenardan 4 mm içeride oluk açılarak delikler aynı eksende delinir.',
        duration: '3 dk',
      },
      {
        stepNumber: '02',
        title: 'Karşılıklı Çift İğne Kilitleme',
        detail:
          'Her delikten iki iğne zıt yönlerde geçirilerek düğümsüz ama kilitli saraç dikişi uygulanır.',
        duration: '4 dk',
      },
      {
        stepNumber: '03',
        title: 'Kenar Perdah ve Doğal Balmumu Koruma',
        detail:
          'Deri kesim kenarları doğal su ve şimşir perdahla parlatılarak uzun ömürlü hâle getirilir.',
        duration: '2 dk',
      },
    ],
    relatedProductIds: ['prod-moda-1', 'prod-hediye-1'],
  },
];

export const INITIAL_CUSTOMER_LEARNING_PROGRESS: CustomerLearningProgress = {
  startedIds: ['learn-1'],
  completedIds: [],
  savedIds: ['learn-3', 'learn-5'],
  completedStepKeys: ['learn-1-step-0'],
  lastVisitedSections: {
    'learn-1': {
      stepNumber: '02',
      stepTitle: 'Kumaş Kenarını Kıvırma',
      updatedAt: 'Bugün',
    },
  },
  interestedEventIds: [],
};

export const POPULAR_SEARCH_TERMS: readonly string[] = [
  'İğne oyası',
  'Amigurumi',
  'Nikâh hediyeliği',
  'Ceviz sunum tahtası',
  'Bez bebek',
  'Kanaviçe',
  'Ahşap oyuncak',
  'Keten masa örtüsü',
];

export const INITIAL_CUSTOMER_PROFILE: CustomerProfile = {
  fullName: 'Selin Arslan',
  firstName: 'Selin',
  lastName: 'Arslan',
  email: 'selin.arslan@ornek.arasta',
  emailVerificationStatus: 'demo_unverified',
  phone: '0532 418 72 90',
  city: 'İstanbul',
  birthDate: '1993-04-18',
  memberSince: 'Ekim 2025',
  accountStatus: 'Aktif Hesap (Yerel Demo)',
  craftInterests: ['İğne Oyası & Çeyiz', 'Doğal Ahşap Mutfak', 'Organik Bebek Oyuncakları'],
  bioNote: 'El dokuması sofra tekstilleri ve doğal ahşap tasarımlarını takip ediyorum.',
};

export const INITIAL_CUSTOMER_PREFERENCES: CustomerAccountPreferences = {
  orderUpdates: true,
  editorialNewsletter: true,
  workshopInvites: true,
  messageAlerts: true,
  campaignEmails: false,
  followedStoreAnnouncements: true,
  allowArtisanDirectContact: true,
  showProfileCityInReviews: true,
  personalizationHistory: true,
};

export const DEMO_ATTACHMENT_GALLERY = [
  {
    id: 'att-sample-1',
    imageUrl: IMAGES.detailIgneOyasi,
    caption: 'Kenar oya renk tonu örneği',
  },
  {
    id: 'att-sample-2',
    imageUrl: IMAGES.detailWoodGrainJoinery,
    caption: 'Ceviz damar & isim kazıma detayı',
  },
  {
    id: 'att-sample-3',
    imageUrl: IMAGES.detailWeddingRibbonWax,
    caption: 'Nikâh kesesi kurdele ve mühür örneği',
  },
  {
    id: 'att-sample-4',
    imageUrl: IMAGES.detailAmigurumi,
    caption: 'Amigurumi iplik renk kartelası',
  },
];

export const INITIAL_CUSTOMER_MESSAGE_THREADS: CustomerMessageThread[] = [
  {
    id: 'cust-thread-1',
    storeId: 'store-nallihan',
    storeName: "Nigar'ın El İşleri",
    artisanName: 'Nigar Çetin',
    artisanCity: 'Nallıhan, Ankara',
    artisanPortrait: IMAGES.portraitFatma,
    orderNumber: 'ARS-2026-4812',
    subOrderNumber: 'ARS-2026-4812-2',
    productTitle: 'İpek İğne Oyası Çeyizlik Başörtüsü & Kanaviçe Kırlent',
    productImage: IMAGES.tradIgneBasortu,
    unreadCount: 1,
    lastMessageAt: 'Bugün · 10:42',
    messages: [
      {
        id: 'cm-101',
        sender: 'customer',
        senderName: 'Selin Arslan',
        text: 'Merhaba Nigar Hanım, ARS-2026-4812 numaralı siparişimdeki başörtüsünün kenar çiçeklerinde krem ve açık adaçayı tonlarını kullanmamız mümkün mü?',
        timestamp: '20 Aralık 2026 · 14:15',
      },
      {
        id: 'cm-102',
        sender: 'vendor',
        senderName: 'Nigar Çetin',
        text: 'Merhaba Selin Hanım, elbette. Ham ipek krem ve yumuşak adaçayı tonlarını eşleştirdik. Kenar zürafasını tamamladık, örnek dokuyu aşağıda paylaşıyorum.',
        timestamp: 'Bugün · 10:42',
        attachments: [
          {
            id: 'att-nigar-1',
            imageUrl: IMAGES.detailIgneOyasi,
            caption: 'Nallıhan ipek iğne oyası renk uyumu (örnek önizleme)',
          },
        ],
      },
    ],
  },
  {
    id: 'cust-thread-2',
    storeId: 'store-milas-ahsap',
    storeName: 'Mehmet Usta Ahşap Atölyesi',
    artisanName: 'Mehmet Demirci',
    artisanCity: 'Milas, Muğla',
    artisanPortrait: IMAGES.masterPortrait,
    orderNumber: 'ARS-2026-4812',
    subOrderNumber: 'ARS-2026-4812-1',
    productTitle: 'Masif Ceviz Şamdan, Vazo & Kırlangıç Tepsi Seti',
    productImage: IMAGES.walnutDecorSet,
    unreadCount: 0,
    lastMessageAt: '19 Aralık 2026 · 16:20',
    messages: [
      {
        id: 'cm-201',
        sender: 'customer',
        senderName: 'Selin Arslan',
        text: 'Mehmet Usta merhaba, tepsinin alt yüzeyine “Arslan Ailesi · 2026” yazısını küçük ve zarif şekilde kazıyabilir misiniz?',
        timestamp: '18 Aralık 2026 · 11:05',
      },
      {
        id: 'cm-202',
        sender: 'vendor',
        senderName: 'Mehmet Demirci',
        text: 'Selin Hanım notunuzu işledik. Ceviz tepsinin alt köşesine ince oyma ile yazdık, balmumu bakım yağını da sürüp korumalı ahşap kutusunda kargoya teslim ettik.',
        timestamp: '19 Aralık 2026 · 16:20',
      },
    ],
  },
  {
    id: 'cust-thread-3',
    storeId: 'store-alacati',
    storeName: "Zeynep'in Hatıra Atölyesi",
    artisanName: 'Zeynep Karaca',
    artisanCity: 'Alaçatı, İzmir',
    artisanPortrait: IMAGES.portraitKaraca,
    orderNumber: 'TKL-2026-904',
    productTitle: 'Lavantalı İpek Kurdeleli Nikâh Hediyeliği (100 Adet Teklif)',
    productImage: IMAGES.lavenderWeddingFavors,
    unreadCount: 1,
    lastMessageAt: 'Dün · 18:10',
    messages: [
      {
        id: 'cm-301',
        sender: 'customer',
        senderName: 'Selin Arslan',
        text: 'Merhaba Zeynep Hanım, Mayıs ayındaki nişanımız için 100 adet lavantalı kese teklif talebi ilettik. Adaçayı kurdele ile numune fotoğrafı görebilir miyiz?',
        timestamp: 'Dün · 15:02',
      },
      {
        id: 'cm-302',
        sender: 'vendor',
        senderName: 'Zeynep Karaca',
        text: 'Merhaba Selin Hanım, talebinizi inceledik. Adaçayı ipek kurdele ve balmumu mühürlü örnek hazırlığı görselini ekledim; beğenirseniz teslim tarihine göre takvime alabiliriz.',
        timestamp: 'Dün · 18:10',
        attachments: [
          {
            id: 'att-zeynep-1',
            imageUrl: IMAGES.detailWeddingRibbonWax,
            caption: 'Kurdele ve balmumu mühür örnek kompozisyonu',
          },
        ],
      },
    ],
  },
];

export const EDITORIAL_STORIES = PHASE7_EDITORIAL_STORIES;

