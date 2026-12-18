import type {
  BranchOverrideRecord,
  CelebrationRecord,
  CommonOfSaintsCode,
  HourSlotOverridesBundle,
  LayerHoursSlotMap,
  LiturgicalColor,
  LiturgicalHourType,
  MassReadingItem,
  RankRuleRecord,
  StructuredLiturgyBlock,
} from '../types/liturgy';
import type {
  SaintLiturgyHoursProper,
  SaintMissalProper,
  SaintProfile,
  VincentianSaintRecord,
} from '../types/heritage';
import {
  findMissalFeastBySaint,
  type MissalMassPartType,
  type VincentianMissalArchive,
  type VincentianMissalFeast,
  type VincentianMissalMassPart,
} from '../lib/vincentian-missal-loader';
import {
  COMMON_OF_SAINTS_LABEL_MAP,
  makeVincentianLayerKey,
} from './liturgical-slot-inheritance';
import { getSaintRouteSlug, toSlug } from '../lib/slug';
import { isRichHtmlContent, richHtmlToPlainText, sanitizeRichTextHtml } from '../lib/rich-text-sanitizer';
import { getVincentianProperEnBySaintId } from '../data/vincentian-propers-en';
import { pickLocalized } from '../lib/i18n';
import type { PersistentCmsState } from './cms-persistence';
import {
  addDeletedIds,
  makeMassDeletionId,
  removeDeletedIds,
} from './cms-persistence';

export interface CommonMassTemplate {
  code: CommonOfSaintsCode;
  labelVi: string;
  labelEn: string;
  defaultColor: LiturgicalColor;
  entranceAntiphonCitation: string;
  entranceAntiphon: string;
  collect: string;
  firstReadingCitation: string;
  firstReadingIntro: string;
  firstReading: string;
  responsorialPsalmCitation: string;
  responsorialPsalmResponse: string;
  responsorialPsalm: string;
  gospelAcclamationCitation: string;
  gospelAcclamation: string;
  gospelCitation: string;
  gospelIntro: string;
  gospel: string;
  prayerOverOfferings: string;
  communionAntiphonCitation: string;
  communionAntiphon: string;
  prayerAfterCommunion: string;
}

/**
 * Canonical Vietnamese Roman Missal Common of Saints templates.
 * Used automatically whenever a Vincentian Saint/Blessed has not yet received
 * custom proper Mass texts in Admin or in the printed Vincentian Missal.
 */
export const COMMON_OF_SAINTS_MASS_TEMPLATES: Record<CommonOfSaintsCode, CommonMassTemplate> = {
  THANH_MUC_TU: {
    code: 'THANH_MUC_TU',
    labelVi: 'Chung Các Mục Tử',
    labelEn: 'Common of Pastors',
    defaultColor: 'WHITE',
    entranceAntiphonCitation: 'Gr 3, 15',
    entranceAntiphon:
      'Đức Chúa phán: Ta sẽ ban cho các ngươi những mục tử đẹp lòng Ta, họ sẽ chăn dắt các ngươi với lòng hiểu biết và khôn ngoan.',
    collect:
      'Lạy Chúa, Chúa đã dùng đức ái mục tử và lòng nhiệt thành loan báo Tin Mừng cho người nghèo mà làm rạng rỡ {SAINT_NAME}. Xin cho chúng con biết noi gương sáng ngời của ngài, hầu sống trọn vẹn ơn gọi phục vụ Đức Kitô nơi những người bé mọn. Chúng con cầu xin nhờ Đức Giêsu Kitô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời. Amen.',
    firstReadingCitation: '1 Cr 1, 26-31',
    firstReadingIntro: 'Bài trích thư thứ nhất của thánh Phaolô tông đồ gửi tín hữu Côrintô.',
    firstReading:
      'Thưa anh em, anh em thử nhìn lại ơn gọi của anh em mà xem: xét theo tiêu chuẩn loài người, không mấy ai trong anh em là người khôn ngoan, không mấy ai là người quyền thế, không mấy ai thuộc dòng dõi cao sang. Nhưng những gì thế gian cho là điên dại, thì Thiên Chúa đã chọn để hạ nhục những kẻ khôn ngoan; những gì thế gian cho là yếu kém, thì Thiên Chúa đã chọn để hạ nhục những kẻ hùng mạnh; những gì thế gian cho là hèn mạt, khinh khi, là không có, thì Thiên Chúa đã chọn để hủy diệt những gì hiện có, hầu không một phàm nhân nào dám tự phụ trước mặt Thiên Chúa.\n\nĐó là lời Chúa.',
    responsorialPsalmCitation: 'Tv 111, 1-2. 3-4. 5-6. 7-8. 9',
    responsorialPsalmResponse: 'Phúc thay người kính sợ Chúa Trời.',
    responsorialPsalm:
      'Phúc thay người kính sợ Chúa Trời,\nvà tha thiết với điều răn của Chúa.\nCon cháu họ sẽ hùng mạnh trên đời,\ndòng dõi kẻ ngay lành sẽ được chúc phúc.\n\nTrong nhà họ, của cải dư đầy,\nđức công chính tồn tại muôn thuở.\nNgười ngay thẳng như ánh sáng chiếu tỏa trong đêm tối,\nngười từ bi, nhân hậu và công chính.\n\nPhúc thay người biết thương xót và cho vay mượn,\nbiết lấy lẽ công bằng mà lo việc của mình.\nKẻ công chính chẳng bao giờ nao núng,\nsẽ muôn đời lưu lại tiếng thơm.',
    gospelAcclamationCitation: 'Lc 4, 18',
    gospelAcclamation:
      'Halêluia. Halêluia. Thần Khí Chúa ngự trên tôi, Người đã xức dầu tấn phong tôi, để tôi loan báo Tin Mừng cho kẻ nghèo hèn. Halêluia.',
    gospelCitation: 'Mt 9, 35-38',
    gospelIntro: 'Tin Mừng Chúa Giêsu Kitô theo thánh Mátthêu.',
    gospel:
      'Khi ấy, Đức Giêsu đi khắp các thành thị, làng mạc, giảng dạy trong các hội đường, rao giảng Tin Mừng Nước Trời và chữa hết mọi bệnh hoạn tật nguyền. Thấy đám đông, Người chạnh lòng thương, vì họ lầm than vất vưởng, như bầy chiên không người chăn dắt. Bấy giờ Người nói với môn đệ rằng: “Lúa chín đầy đồng, mà thợ gặt lại ít. Vậy anh em hãy xin chủ mùa gặt sai thợ ra gặt lúa về.”\n\nĐó là lời Chúa.',
    prayerOverOfferings:
      'Lạy Chúa, trong ngày kính nhớ {SAINT_NAME}, chúng con thành tâm tiến dâng lên Chúa lễ vật này. Xin Chúa vui lòng chấp nhận, và nhờ mầu nhiệm thánh thể chúng con cử hành, xin cho đời sống chúng con trở nên của lễ đẹp lòng Chúa và sinh ích cho anh chị em nghèo khổ. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
    communionAntiphonCitation: 'Tv 106, 8-9',
    communionAntiphon:
      'Hãy cảm tạ Đức Chúa vì tình thương của Người, vì bao kỳ công Người làm cho nhân loại: Người cho kẻ khát được thỏa thuê, cho kẻ đói ăn no đầy tràn ơn phúc.',
    prayerAfterCommunion:
      'Lạy Chúa, chúng con vừa được bổ sức bằng Mình và Máu Thánh Con Chúa trong ngày mừng kính {SAINT_NAME}. Xin cho lương thực thiêng liêng này thêm sức mạnh để chúng con hăng say thi hành bác ái và trung thành bước theo Đức Kitô đến cùng. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
  },
  THANH_TU_DAO: {
    code: 'THANH_TU_DAO',
    labelVi: 'Chung Các Thánh Tử Đạo',
    labelEn: 'Common of Martyrs',
    defaultColor: 'RED',
    entranceAntiphonCitation: 'x. Kh 7, 14',
    entranceAntiphon:
      'Đây là những vị đã đến từ cơn thử thách lớn lao; các ngài đã giặt sạch và tẩy trắng áo mình trong Máu Con Chiên.',
    collect:
      'Lạy Thiên Chúa toàn năng hằng hữu, Chúa đã ban cho {SAINT_NAME} sức mạnh phi thường để hiến dâng mạng sống làm chứng cho đức tin và tình yêu Đức Kitô. Xin nhận lời ngài chuyển cầu mà ban cho chúng con biết kiên vững trong niềm tin và sẵn sàng làm chứng cho Tin Mừng giữa mọi thử thách ở đời này. Chúng con cầu xin nhờ Đức Giêsu Kitô, Con Chúa, là Thiên Chúa và là Chúa chúng con. Amen.',
    firstReadingCitation: 'Rm 8, 31b-39',
    firstReadingIntro: 'Bài trích thư của thánh Phaolô tông đồ gửi tín hữu Rôma.',
    firstReading:
      'Thưa anh em, có Thiên Chúa bênh đỡ chúng ta, ai còn chống lại được chúng ta? Đến như chính Con Một, Thiên Chúa cũng chẳng tha, nhưng đã trao nộp vì hết thảy chúng ta. Một khi đã ban Người Con đó, lẽ nào Thiên Chúa lại chẳng rộng ban tất cả cho chúng ta? Ai sẽ tách chúng ta ra khỏi tình yêu của Đức Kitô? Phải chăng là gian truân, khốn khổ, đói rách, hiểm nguy, bắt bớ, gươm giáo? Nhưng trong mọi thử thách ấy, chúng ta toàn thắng nhờ Đấng đã yêu mến chúng ta.\n\nĐó là lời Chúa.',
    responsorialPsalmCitation: 'Tv 125, 1-2ab. 2cd-3. 4-5. 6',
    responsorialPsalmResponse: 'Ai nghẹn ngào ra đi gieo giống, mùa gặt mai sau khấp khởi mừng.',
    responsorialPsalm:
      'Khi Chúa dẫn tù nhân Xion trở về,\nta tưởng mình như giữa giấc mơ.\nVang vang ngoài miệng câu cười nói,\nrộn rã trên môi khúc nhạc mừng.\n\nBấy giờ trong dân ngoại lắm kẻ nói nhau:\n“Việc Chúa làm cho họ vĩ đại thay!”\nViệc Chúa làm cho ta, ôi vĩ đại!\nTa thấy mình chan chứa một niềm vui.\n\nHọ ra đi, đi mà nức nở,\nmang hạt giống vãi gieo.\nLúc trở về, về reo hớn hở,\nvác nặng gánh lúa vàng.',
    gospelAcclamationCitation: 'Mt 5, 10',
    gospelAcclamation:
      'Halêluia. Halêluia. Phúc thay ai bị bách hại vì sống công chính, vì Nước Trời là của họ. Halêluia.',
    gospelCitation: 'Ga 12, 24-26',
    gospelIntro: 'Tin Mừng Chúa Giêsu Kitô theo thánh Gioan.',
    gospel:
      'Khi ấy, Đức Giêsu nói với các môn đệ rằng: “Thật, Thầy bảo thật anh em, nếu hạt lúa gieo vào lòng đất mà không chết đi, thì nó vẫn trơ trọi một mình; còn nếu chết đi, nó mới sinh được nhiều hạt khác. Ai yêu quý mạng sống mình, thì sẽ mất; còn ai coi thường mạng sống mình ở đời này, thì sẽ giữ lại được cho sự sống đời đời. Ai phục vụ Thầy, thì hãy theo Thầy; và Thầy ở đâu, kẻ phục vụ Thầy cũng sẽ ở đó.”\n\nĐó là lời Chúa.',
    prayerOverOfferings:
      'Lạy Chúa, xin thánh hóa lễ vật chúng con dâng tiến trong ngày mừng kính {SAINT_NAME}, vị chứng nhân anh dũng của Đức Kitô, để nhờ hy tế thập giá này, chúng con được đầy tràn sức mạnh Thánh Thần mà trung thành với Chúa trọn đời. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
    communionAntiphonCitation: 'Mt 16, 24',
    communionAntiphon:
      'Chúa phán: Ai muốn theo Thầy, phải từ bỏ chính mình, vác thập giá mình mà theo Thầy.',
    prayerAfterCommunion:
      'Lạy Chúa, chúng con đã được tham dự bàn tiệc Thánh Thể trong ngày mừng {SAINT_NAME}. Xin cho chúng con noi gương kiên trung của ngài, biết mến yêu Đức Kitô hơn mọi sự và luôn sẵn sàng làm chứng cho chân lý của Chúa. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
  },
  THANH_TRINH_NU: {
    code: 'THANH_TRINH_NU',
    labelVi: 'Chung Các Trinh Nữ',
    labelEn: 'Common of Virgins',
    defaultColor: 'WHITE',
    entranceAntiphonCitation: 'x. Mt 25, 6',
    entranceAntiphon:
      'Đây là vị trinh nữ khôn ngoan trong số các trinh nữ thận trọng, đã cầm đèn cháy sáng đi đón Đức Kitô.',
    collect:
      'Lạy Chúa, Chúa đã đặt {SAINT_NAME} nên gương sáng về lòng trinh khiết và đức ái hiến thân phục vụ người nghèo. Xin cho chúng con biết yêu mến Đức Kitô hết lòng và phục vụ anh chị em với tâm hồn đơn sơ, khiêm nhường. Chúng con cầu xin nhờ Đức Giêsu Kitô, Con Chúa, là Thiên Chúa và là Chúa chúng con. Amen.',
    firstReadingCitation: '1 Cr 7, 25-35',
    firstReadingIntro: 'Bài trích thư thứ nhất của thánh Phaolô tông đồ gửi tín hữu Côrintô.',
    firstReading:
      'Thưa anh em, người phụ nữ không có chồng, cũng như người trinh nữ, thì lo lắng việc Chúa, để được nên thánh cả thân xác lẫn tinh thần. Tôi nói điều đó vì lợi ích của chính anh em, để giúp anh em sống xứng đáng và chuyên tâm phụng sự Chúa không gì ngăn trở.\n\nĐó là lời Chúa.',
    responsorialPsalmCitation: 'Tv 44, 11-12. 14-15. 16-17',
    responsorialPsalmResponse: 'Kìa Tân Lang đang đến, hãy ra đón rước Người.',
    responsorialPsalm:
      'Nghe đây, hỡi thiếu nữ, đưa mắt nhìn và lắng tai nghe:\nHãy quên đi dân tộc, quên cả nhà thân phụ!\nNét duyên dáng của nàng làm quân vương say đắm,\nNgười là chúa của nàng, hãy phủ phục trước tôn nhan.\n\nÁo nàng dệt bằng kim tuyến, người ta dẫn nàng vào yết kiến quân vương,\ntheo sau có các trinh nữ bạn nàng cùng tiến vào.\nTrong niềm vui hân hoan phấn khởi,\ncác nàng bước vào cung điện nhà vua.',
    gospelAcclamationCitation: 'x. Mt 25, 1. 6',
    gospelAcclamation:
      'Halêluia. Halêluia. Đây là vị trinh nữ khôn ngoan đã cầm đèn cháy sáng tiến ra đón Đức Kitô. Halêluia.',
    gospelCitation: 'Mt 25, 1-13',
    gospelIntro: 'Tin Mừng Chúa Giêsu Kitô theo thánh Mátthêu.',
    gospel:
      'Khi ấy, Đức Giêsu kể cho các môn đệ dụ ngôn này: “Nước Trời sẽ giống như chuyện mười trinh nữ cầm đèn ra đón chú rể. Trong đó có năm cô dại và năm cô khôn. Các cô khôn mang đèn thì đem theo dầu đựng trong bình. Nửa đêm có tiếng la lên: ‘Chú rể kia rồi, ra đón đi!’ Những cô đã sẵn sàng được đi theo chú rể vào dự tiệc cưới. Vậy anh em hãy canh thức, vì anh em không biết ngày nào, giờ nào.”\n\nĐó là lời Chúa.',
    prayerOverOfferings:
      'Lạy Chúa, trong ngày lễ kính {SAINT_NAME}, chúng con kính dâng lên Chúa lễ vật này. Xin thương chấp nhận và giúp chúng con luôn giữ lòng trung trinh, tỉnh thức đón chờ Đức Kitô đến. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
    communionAntiphonCitation: 'Mt 25, 6',
    communionAntiphon:
      'Kìa Tân Lang đã đến, hãy ra đón Đức Kitô là Chúa.',
    prayerAfterCommunion:
      'Lạy Chúa, nhờ Mình và Máu Thánh Con Chúa nuôi dưỡng, xin cho chúng con biết noi gương {SAINT_NAME}, sống tâm tình đơn sơ, thanh khiết và tận tụy trong tình yêu Chúa đến trọn đời. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
  },
  THANH_NAM: {
    code: 'THANH_NAM',
    labelVi: 'Chung Các Thánh Nam & Tu Sĩ',
    labelEn: 'Common of Holy Men & Religious',
    defaultColor: 'WHITE',
    entranceAntiphonCitation: 'x. Tv 1, 2-3',
    entranceAntiphon:
      'Người công chính vui thích trong lề luật Đức Chúa, và suy niệm luật Người đêm ngày; người ấy như cây trồng bên dòng suối, đúng mùa sẽ trổ sinh hoa trái.',
    collect:
      'Lạy Chúa, Chúa đã gọi {SAINT_NAME} bước theo Đức Kitô trên con đường bác ái và khiêm nhường của Gia Đình Vinh Sơn. Xin nhận lời ngài cầu thay nguyện giúp, để chúng con biết yêu thương và phục vụ những người nghèo khổ với cả tấm lòng, hầu đáng hưởng phần thưởng Nước Trời. Chúng con cầu xin nhờ Đức Giêsu Kitô, Con Chúa, là Thiên Chúa và là Chúa chúng con. Amen.',
    firstReadingCitation: 'Cl 3, 12-17',
    firstReadingIntro: 'Bài trích thư của thánh Phaolô tông đồ gửi tín hữu Côlôxê.',
    firstReading:
      'Thưa anh em, anh em là những người được Thiên Chúa tuyển lựa, hiến thánh và yêu thương. Vì thế, anh em hãy có lòng thương cảm, nhân hậu, khiêm nhu, hiền hòa và nhẫn nại. Hãy chịu đựng và tha thứ cho nhau. Trên hết mọi đức tính, anh em phải có lòng bác ái: đó là mối dây liên kết tuyệt hảo. Và bao giờ anh em làm việc gì, hãy làm tất cả vì danh Chúa Giêsu, nhờ Người mà tạ ơn Thiên Chúa Cha.\n\nĐó là lời Chúa.',
    responsorialPsalmCitation: 'Tv 15, 1-2a và 5. 7-8. 11',
    responsorialPsalmResponse: 'Lạy Chúa, chính Ngài là phần sản nghiệp của con.',
    responsorialPsalm:
      'Lạy Chúa Trời, xin giữ gìn con,\nvì bên Ngài, con đang ẩn náu.\nCon thưa cùng Chúa: “Ngài là Chúa của con,\nlạy Chúa, chính Ngài là phần gia nghiệp và là phần chén của con.”\n\nCon chúc tụng Chúa, Đấng đã khuyên răn con,\nngay trong đêm tối, lòng con cũng được dạy bảo.\nCon luôn đặt Chúa ở trước mặt con,\ncó Ngài ở bên, con chẳng nao núng.\n\nNgài sẽ dạy con biết đường về cõi sống:\ntrước Thánh Nhan, ôi vui sướng tràn trề,\nở bên Ngài, hoan lạc chẳng hề vơi.',
    gospelAcclamationCitation: 'Mt 5, 3',
    gospelAcclamation:
      'Halêluia. Halêluia. Phúc thay ai có tâm hồn nghèo khó, vì Nước Trời là của họ. Halêluia.',
    gospelCitation: 'Mt 25, 31-40',
    gospelIntro: 'Tin Mừng Chúa Giêsu Kitô theo thánh Mátthêu.',
    gospel:
      'Khi ấy, Đức Giêsu phán cùng các môn đệ rằng: “Khi Con Người đến trong vinh quang của Người, Đức Vua sẽ phán cùng những người ở bên phải rằng: ‘Nào những kẻ Cha Ta chúc phúc, hãy đến thừa hưởng Vương Quốc dọn sẵn cho các ngươi ngay từ thuở tạo thiên lập địa. Vì xưa Ta đói, các ngươi đã cho ăn; Ta khát, các ngươi đã cho uống; Ta là khách lạ, các ngươi đã tiếp rước; Ta trần truồng, các ngươi đã cho mặc; Ta đau yếu, các ngươi đã thăm nom; Ta ngồi tù, các ngươi đã đến hỏi han.’ Ta bảo thật các ngươi: mỗi lần các ngươi làm như thế cho một trong những anh em bé nhỏ nhất của Ta đây, là các ngươi đã làm cho chính Ta vậy.”\n\nĐó là lời Chúa.',
    prayerOverOfferings:
      'Lạy Chúa, xin đón nhận lễ vật chúng con tiến dâng trong ngày kính nhớ {SAINT_NAME}, và xin biến đổi tâm hồn chúng con nên giống Đức Kitô hơn mỗi ngày, để chúng con biết chia sẻ bánh hằng ngày và tình yêu thương cho mọi anh chị em. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
    communionAntiphonCitation: 'Mt 25, 40',
    communionAntiphon:
      'Chúa phán: Thật, Ta bảo các ngươi, mỗi lần các ngươi làm như thế cho một trong những anh em bé nhỏ nhất của Ta đây, là các ngươi đã làm cho chính Ta vậy.',
    prayerAfterCommunion:
      'Lạy Chúa, chúng con đã được lãnh nhận lương thực trường sinh trong ngày kính nhớ {SAINT_NAME}. Xin cho ân sủng bí tích này khơi dậy nơi chúng con lòng nhiệt thành bác ái, để mọi việc chúng con làm đều tôn vinh danh Chúa. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
  },
  THANH_NU: {
    code: 'THANH_NU',
    labelVi: 'Chung Các Thánh Nữ & Nữ Tu Bác Ái',
    labelEn: 'Common of Holy Women & Sisters of Charity',
    defaultColor: 'WHITE',
    entranceAntiphonCitation: 'x. Cn 31, 20. 30',
    entranceAntiphon:
      'Người phụ nữ đạo đức mở rộng bàn tay cho kẻ nghèo hèn và giang tay giúp đỡ người túng thiếu; người phụ nữ kính sợ Đức Chúa đáng được ngợi khen.',
    collect:
      'Lạy Thiên Chúa giàu lòng thương xót, Chúa đã cho {SAINT_NAME} nhận ra dung mạo Đức Kitô nơi những người đau khổ và tận tình phục vụ họ với tâm hồn hiền mẫu. Xin cho chúng con biết noi gương ngài, sống đức ái chân thành và khiêm nhường phục vụ tha nhân mỗi ngày. Chúng con cầu xin nhờ Đức Giêsu Kitô, Con Chúa, là Thiên Chúa và là Chúa chúng con. Amen.',
    firstReadingCitation: 'Cn 31, 10-13. 19-20. 30-31',
    firstReadingIntro: 'Bài trích sách Châm Ngôn.',
    firstReading:
      'Người phụ nữ đảm đang, ai tìm đâu cho thấy? Nàng quý giá hơn châu ngọc gấp bội phần. Nàng mở rộng bàn tay cho người nghèo khổ, giang tay giúp đỡ kẻ túng thiếu. Duyên dáng là giả dối, sắc đẹp là phù vân; chỉ người phụ nữ kính sợ Đức Chúa mới đáng được ngợi khen. Hãy trả công xứng đáng với thành quả tay nàng, và tại cửa thành, chính việc làm của nàng sẽ ca tụng nàng.\n\nĐó là lời Chúa.',
    responsorialPsalmCitation: 'Tv 33, 2-3. 4-5. 6-7. 8-9',
    responsorialPsalmResponse: 'Tôi sẽ chúc tụng Chúa trong suốt mọi thời đại.',
    responsorialPsalm:
      'Tôi sẽ chúc tụng Chúa trong suốt mọi thời đại,\nmiệng tôi hằng vang tiếng ngợi khen Người.\nTrong Chúa, linh hồn tôi hãnh diện,\nbạn nghèo ơi, hãy nghe và hãy mừng vui.\n\nHãy cùng tôi ngợi khen Đức Chúa,\nta đồng thanh tán tụng danh Người.\nTôi đã tìm kiếm Chúa, và Người đáp lại,\ngiải thoát cho khỏi mọi nỗi kinh hoàng.\n\nHãy nghiệm xem Chúa tốt lành biết mấy:\nhạnh phúc thay kẻ ẩn náu bên Người!',
    gospelAcclamationCitation: '1 Ga 4, 12',
    gospelAcclamation:
      'Halêluia. Halêluia. Nếu chúng ta yêu thương nhau, thì Thiên Chúa ở lại trong chúng ta, và tình yêu của Người nơi chúng ta mới nên hoàn hảo. Halêluia.',
    gospelCitation: 'Lc 10, 38-42',
    gospelIntro: 'Tin Mừng Chúa Giêsu Kitô theo thánh Luca.',
    gospel:
      'Khi ấy, Đức Giêsu vào một làng kia. Có một người phụ nữ tên là Mácta đón Người vào nhà. Cô có người em gái tên là Maria. Cô này cứ ngồi bên chân Chúa mà nghe lời Người dạy. Còn cô Mácta thì tất bật lo việc phục vụ. Chúa đáp: “Mácta! Mácta ơi! Chị băn khoăn lo lắng nhiều chuyện quá! Chỉ có một chuyện cần thiết mà thôi. Maria đã chọn phần tốt nhất và sẽ không bị lấy đi.”\n\nĐó là lời Chúa.',
    prayerOverOfferings:
      'Lạy Chúa, trong ngày mừng kính {SAINT_NAME}, chúng con kính dâng lên Chúa của lễ này với lòng tri ân. Xin Chúa thương thánh hóa để cuộc đời chúng con cũng nên lời ca tụng tình yêu Chúa giữa lòng nhân loại. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
    communionAntiphonCitation: 'Lc 10, 42',
    communionAntiphon:
      'Chỉ có một điều cần thiết: lắng nghe lời Chúa và đem ra thực hành trong yêu thương.',
    prayerAfterCommunion:
      'Lạy Chúa, chúng con cảm tạ Chúa đã nuôi dưỡng chúng con bằng Tấm Bánh Trường Sinh trong ngày kính nhớ {SAINT_NAME}. Xin cho chúng con biết mang tình yêu và bình an của Chúa đến cho mọi người đang đau khổ và bị bỏ rơi. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
  },
  THANH_TIEN_SI: {
    code: 'THANH_TIEN_SI',
    labelVi: 'Chung Các Tiến Sĩ Hội Thánh',
    labelEn: 'Common of Doctors of the Church',
    defaultColor: 'WHITE',
    entranceAntiphonCitation: 'Hc 15, 5',
    entranceAntiphon:
      'Giữa cộng đoàn, Chúa mở miệng người ấy, ban tràn đầy thần khí khôn ngoan thông suốt, và khoác cho áo vinh quang rạng ngời.',
    collect:
      'Lạy Chúa, Chúa đã dùng ánh sáng khôn ngoan và lòng mến chân lý mà hướng dẫn {SAINT_NAME} phục vụ Hội Thánh. Xin cho chúng con biết gắn bó với lời chân lý của Chúa và thực hành bằng chính đời sống bác ái mỗi ngày. Chúng con cầu xin nhờ Đức Giêsu Kitô, Con Chúa, là Thiên Chúa và là Chúa chúng con. Amen.',
    firstReadingCitation: 'Kn 7, 7-10. 15-16',
    firstReadingIntro: 'Bài trích sách Khôn Ngoan.',
    firstReading:
      'Tôi đã cầu nguyện, và Thiên Chúa ban cho tôi sự thông minh; tôi đã kêu xin, và thần khí Đức Khôn Ngoan đã đến với tôi. Tôi quý trọng Đức Khôn Ngoan hơn vương trượng và ngai vàng; so với Đức Khôn Ngoan, tôi coi giàu sang chẳng nghĩa lý gì.\n\nĐó là lời Chúa.',
    responsorialPsalmCitation: 'Tv 118, 9. 10. 11. 12. 13. 14',
    responsorialPsalmResponse: 'Lạy Chúa, xin dạy con thánh chỉ của Ngài.',
    responsorialPsalm:
      'Tuổi xuân biết sống thế nào cho trong sạch?\nThưa bằng cách tuân giữ lời Ngài.\nCon hết lòng tìm kiếm Chúa,\nxin đừng để con lạc xa mệnh lệnh của Ngài.',
    gospelAcclamationCitation: 'Mt 5, 16',
    gospelAcclamation:
      'Halêluia. Halêluia. Ánh sáng của anh em phải chiếu giãi trước mặt thiên hạ, để họ thấy những công việc tốt đẹp anh em làm mà tôn vinh Cha của anh em. Halêluia.',
    gospelCitation: 'Mt 5, 13-19',
    gospelIntro: 'Tin Mừng Chúa Giêsu Kitô theo thánh Mátthêu.',
    gospel:
      'Khi ấy, Đức Giêsu nói với các môn đệ rằng: “Chính anh em là muối cho đời, chính anh em là ánh sáng cho trần gian. Ai thi hành và dạy người ta thi hành các điều răn của Chúa, thì sẽ được gọi là lớn trong Nước Trời.”\n\nĐó là lời Chúa.',
    prayerOverOfferings:
      'Lạy Chúa, xin nhận lấy của lễ chúng con dâng trong ngày kính nhớ {SAINT_NAME}, để ánh sáng Tin Mừng chiếu soi tâm trí chúng con và thúc đẩy chúng con trung thành bước theo Đức Kitô. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
    communionAntiphonCitation: '1 Cr 1, 23-24',
    communionAntiphon:
      'Chúng tôi rao giảng một Đấng Kitô bị đóng đinh, chính Người là sức mạnh và là sự khôn ngoan của Thiên Chúa.',
    prayerAfterCommunion:
      'Lạy Chúa, được nuôi dưỡng bằng Bánh Hằng Sống trong ngày lễ {SAINT_NAME}, xin cho chúng con luôn kiên trì học hỏi và làm chứng cho chân lý cứu độ của Chúa. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
  },
  DUC_MARIA: {
    code: 'DUC_MARIA',
    labelVi: 'Chung Đức Trinh Nữ Maria',
    labelEn: 'Common of the Blessed Virgin Mary',
    defaultColor: 'WHITE',
    entranceAntiphonCitation: 'x. Lc 1, 28. 42',
    entranceAntiphon:
      'Kính chào Đức Trinh Nữ Maria đầy ân sủng, Đức Chúa ở cùng Mẹ; Mẹ có phúc hơn mọi người nữ.',
    collect:
      'Lạy Chúa, khi mừng kính {SAINT_NAME}, chúng con nài xin Chúa ban tràn đầy ân sủng, để nhờ lời Đức Trinh Nữ Maria chuyển cầu, chúng con luôn vững bước trên con đường cứu độ và tận tâm phục vụ anh chị em nghèo khó. Chúng con cầu xin nhờ Đức Giêsu Kitô, Con Chúa, là Thiên Chúa và là Chúa chúng con. Amen.',
    firstReadingCitation: 'Gl 4, 4-7',
    firstReadingIntro: 'Bài trích thư của thánh Phaolô tông đồ gửi tín hữu Galát.',
    firstReading:
      'Thưa anh em, khi thời gian tới hồi viên mãn, Thiên Chúa đã sai Con mình tới, sinh làm con một người phụ nữ, và sống dưới Lề Luật, để chuộc những ai sống dưới Lề Luật, hầu chúng ta nhận được ơn làm nghĩa tử.\n\nĐó là lời Chúa.',
    responsorialPsalmCitation: 'Lc 1, 46-55',
    responsorialPsalmResponse: 'Đấng Toàn Năng đã làm cho tôi biết bao điều cao cả.',
    responsorialPsalm:
      'Linh hồn tôi ngợi khen Đức Chúa,\nthần trí tôi hớn hở vui mừng vì Thiên Chúa, Đấng cứu độ tôi.\nPhận nữ tỳ hèn mọn, Người đoái thương nhìn tới;\ntừ nay hết mọi đời sẽ khen tôi diễm phúc.',
    gospelAcclamationCitation: 'Lc 1, 28',
    gospelAcclamation:
      'Halêluia. Halêluia. Kính chào Bà đầy ơn phúc, Đức Chúa ở cùng Bà. Halêluia.',
    gospelCitation: 'Ga 2, 1-11',
    gospelIntro: 'Tin Mừng Chúa Giêsu Kitô theo thánh Gioan.',
    gospel:
      'Khi ấy, có tiệc cưới tại Cana miền Galilê. Trong tiệc cưới có thân mẫu Đức Giêsu. Khi thấy thiếu rượu, thân mẫu Đức Giêsu nói với Người: “Họ hết rượu rồi.” Và bà bảo các gia nhân: “Người bảo gì, các anh cứ việc làm theo.”\n\nĐó là lời Chúa.',
    prayerOverOfferings:
      'Lạy Chúa, xin đón nhận lễ vật chúng con tiến dâng trong ngày kính nhớ {SAINT_NAME}, để nhờ lời chuyển cầu của Đức Trinh Nữ Maria, chúng con luôn sẵn sàng thưa tiếng xin vâng với thánh ý Chúa. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
    communionAntiphonCitation: 'Lc 1, 48-49',
    communionAntiphon:
      'Từ nay hết mọi đời sẽ khen tôi diễm phúc, vì Đấng Toàn Năng đã làm cho tôi biết bao điều cao cả.',
    prayerAfterCommunion:
      'Lạy Chúa, nhờ Mình và Máu Thánh Con Chúa nuôi dưỡng, xin cho chúng con biết noi gương Đức Mẹ Maria, hằng lắng nghe và đem Lời Chúa ra thực hành trong đời sống hằng ngày. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
  },
  THANH_TONG_DO: {
    code: 'THANH_TONG_DO',
    labelVi: 'Chung Các Thánh Tông Đồ',
    labelEn: 'Common of Apostles',
    defaultColor: 'RED',
    entranceAntiphonCitation: 'x. Tv 138, 17',
    entranceAntiphon:
      'Lạy Thiên Chúa, các bằng hữu Ngài thật đáng kính tôn, uy quyền các ngài quả là kiên vững.',
    collect:
      'Lạy Chúa, Chúa đã đặt nền tảng Hội Thánh trên các Thánh Tông Đồ và sai các ngài đi loan báo Tin Mừng khắp muôn dân. Trong ngày mừng kính {SAINT_NAME}, xin ban cho chúng con lòng nhiệt thành tông đồ để làm chứng cho tình yêu Đức Kitô giữa thế gian. Chúng con cầu xin nhờ Đức Giêsu Kitô, Con Chúa, là Thiên Chúa và là Chúa chúng con. Amen.',
    firstReadingCitation: 'Ep 2, 19-22',
    firstReadingIntro: 'Bài trích thư của thánh Phaolô tông đồ gửi tín hữu Êphêxô.',
    firstReading:
      'Thưa anh em, anh em là người nhà của Thiên Chúa, được xây dựng trên nền móng là các Tông Đồ và ngôn sứ, còn đá tảng góc tường là chính Đức Kitô Giêsu.\n\nĐó là lời Chúa.',
    responsorialPsalmCitation: 'Tv 18, 2-3. 4-5',
    responsorialPsalmResponse: 'Tiếng các ngài vang dội khắp hoàn cầu.',
    responsorialPsalm:
      'Trời xanh tường thuật vinh quang Thiên Chúa,\nkhông trung loan báo việc tay Người làm.\nChẳng một lời một lẽ, chẳng nghe thấy âm thanh,\nmà tiếng vang đã dội khắp hoàn cầu.',
    gospelAcclamationCitation: 'Ga 15, 16',
    gospelAcclamation:
      'Halêluia. Halêluia. Chính Thầy đã chọn anh em và cắt cử anh em để anh em ra đi, sinh được hoa trái. Halêluia.',
    gospelCitation: 'Ga 15, 12-17',
    gospelIntro: 'Tin Mừng Chúa Giêsu Kitô theo thánh Gioan.',
    gospel:
      'Khi ấy, Đức Giêsu nói với các môn đệ rằng: “Đây là điều răn của Thầy: anh em hãy yêu thương nhau như Thầy đã yêu thương anh em. Không có tình thương nào cao cả hơn tình thương của người đã hy sinh tính mạng vì bạn hữu của mình.”\n\nĐó là lời Chúa.',
    prayerOverOfferings:
      'Lạy Chúa, trong ngày mừng kính {SAINT_NAME}, xin thương nhận lễ vật chúng con tiến dâng và củng cố đức tin của chúng con vững bền trên nền tảng các Tông Đồ. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
    communionAntiphonCitation: 'Ga 15, 16',
    communionAntiphon:
      'Chính Thầy đã chọn anh em, để anh em ra đi, sinh được hoa trái, và hoa trái của anh em tồn tại.',
    prayerAfterCommunion:
      'Lạy Chúa, chúng con vừa lãnh nhận Mình và Máu Thánh Đức Kitô. Xin cho chúng con nhờ sức mạnh bí tích này mà kiên trì trong lời giảng dạy của các Tông Đồ và trong tình bác ái huynh đệ. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
  },
  CUNG_HIEN: {
    code: 'CUNG_HIEN',
    labelVi: 'Chung Cung Hiến Nhà Thờ',
    labelEn: 'Common of the Dedication of a Church',
    defaultColor: 'WHITE',
    entranceAntiphonCitation: 'St 28, 17',
    entranceAntiphon:
      'Nơi đây thật khả kính biết bao! Đây là nhà của Thiên Chúa và là cửa dẫn vào trời cao.',
    collect:
      'Lạy Chúa, Chúa dùng những viên đá sống động và tinh tuyển mà xây dựng nơi cư ngụ muôn đời cho Chúa. Trong ngày kính nhớ {SAINT_NAME}, xin cho cộng đoàn chúng con luôn hiệp nhất trong Thánh Thần và trở nên đền thờ sống động ca ngợi tình thương Chúa. Chúng con cầu xin nhờ Đức Giêsu Kitô, Con Chúa, là Thiên Chúa và là Chúa chúng con. Amen.',
    firstReadingCitation: '1 Pr 2, 4-9',
    firstReadingIntro: 'Bài trích thư thứ nhất của thánh Phêrô tông đồ.',
    firstReading:
      'Anh em thân mến, hãy đến gần Đức Kitô, viên đá sống động bị người ta loại bỏ, nhưng đã được Thiên Chúa chọn lựa và coi là quý giá. Hãy để Thiên Chúa dùng anh em như những viên đá sống động mà xây nên ngôi Đền Thờ thiêng liêng.\n\nĐó là lời Chúa.',
    responsorialPsalmCitation: 'Tv 83, 3. 4. 5 và 10. 11',
    responsorialPsalmResponse: 'Lạy Chúa các đạo binh, đền thánh Ngài khả ái biết bao!',
    responsorialPsalm:
      'Linh hồn con khao khát mong chờ tới khuôn viên đền Chúa.\nHạnh phúc thay người ở trong nhà Chúa, được ca ngợi Ngài suốt tháng năm dài.',
    gospelAcclamationCitation: '2 Sb 7, 16',
    gospelAcclamation:
      'Halêluia. Halêluia. Ta đã chọn và thánh hóa ngôi nhà này, để danh Ta ngự tại đây mãi mãi. Halêluia.',
    gospelCitation: 'Lc 19, 1-10',
    gospelIntro: 'Tin Mừng Chúa Giêsu Kitô theo thánh Luca.',
    gospel:
      'Khi ấy, Đức Giêsu vào thành Giêrikhô và đi ngang qua thành phố ấy. Người nói với ông Giakêu: “Hôm nay, ơn cứu độ đã đến cho nhà này.”\n\nĐó là lời Chúa.',
    prayerOverOfferings:
      'Lạy Chúa, xin vui lòng chấp nhận lễ vật chúng con tiến dâng trong ngày kính nhớ {SAINT_NAME}, để nhờ ân sủng Chúa, tâm hồn chúng con luôn xứng đáng là đền thờ của Chúa Thánh Thần. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con. Amen.',
    communionAntiphonCitation: '1 Pr 2, 5',
    communionAntiphon:
      'Anh em hãy trở nên những viên đá sống động, hợp nên ngôi Đền Thờ thiêng liêng, một hàng tư tế thánh thiện.',
    prayerAfterCommunion:
      'Lạy Chúa, xin cho bánh thánh chúng con vừa rước trong ngày mừng {SAINT_NAME} xây dựng chúng con nên một thân thể duy nhất trong Đức Kitô, Chúa chúng con. Amen.',
  },
};

export interface UnifiedMissalPartItem {
  id: string;
  partType: MissalMassPartType;
  label: string;
  citation?: string;
  subtitle?: string;
  intro?: string;
  psalmResponse?: string;
  stanzas?: string[][];
  lines?: string[];
  paragraphs?: string[];
  /** Optional sanitized rich HTML edited by Admin in Tab 3 */
  richHtml?: string;
}

export interface UnifiedVincentianMissalEntry {
  saintId: string;
  routeSlug: string;
  celebrationSlug?: string;
  feastMonth: number;
  feastDay: number;
  ddmm: string;
  mmdd: string;
  vietnameseTitle: string;
  displayTitle: string;
  internationalTitle?: string;
  roleSubtitle: string;
  branchCode: string;
  canonizationRank: SaintProfile['canonizationRank'];
  rankCode: string;
  rankLabel: string;
  liturgicalColor: LiturgicalColor;
  commonCode: CommonOfSaintsCode;
  commonLabel: string;
  dataSource: 'PROPER_CMS' | 'MISSAL_BOOK' | 'COMMON_FALLBACK';
  massParts: UnifiedMissalPartItem[];
  appendix?: VincentianMissalFeast['appendix'];
  saint: SaintProfile;
}

/**
 * Infers the most liturgically appropriate Common of Saints for a Vincentian Saint/Blessed
 * when no explicit `commonOfSaints` is set yet.
 */
export function inferCommonOfSaintsForSaint(
  saint: Pick<SaintProfile, 'id' | 'branchCode' | 'commonOfSaints' | 'missal' | 'translations'>
): CommonOfSaintsCode {
  if (saint.missal?.commonFallback) return saint.missal.commonFallback;
  if (saint.commonOfSaints) return saint.commonOfSaints;

  const titleHaystack = [
    saint.translations?.vi?.fullName ?? '',
    saint.translations?.vi?.religiousTitle ?? '',
    saint.translations?.en?.fullName ?? '',
    saint.translations?.en?.religiousTitle ?? '',
  ]
    .join(' ')
    .toLowerCase();

  if (/(tử\s*đạo|martyr)/i.test(titleHaystack)) {
    return 'THANH_TU_DAO';
  }
  if (/(trinh\s*nữ|virgin)/i.test(titleHaystack)) {
    return 'THANH_TRINH_NU';
  }
  if (/(đức\s*mẹ|maria\s*vô\s*nhiễm|our\s*lady|virgin\s*mary)/i.test(titleHaystack)) {
    return 'DUC_MARIA';
  }
  if (/(tông\s*đồ|apostle)/i.test(titleHaystack)) {
    return 'THANH_TONG_DO';
  }
  if (/(tiến\s*sĩ|doctor)/i.test(titleHaystack)) {
    return 'THANH_TIEN_SI';
  }
  if (/(giám\s*mục|linh\s*mục|bishop|priest|founder.*cm|mission)/i.test(titleHaystack) || saint.branchCode === 'CM') {
    return 'THANH_MUC_TU';
  }
  if (
    saint.branchCode === 'DC' ||
    /(nữ\s*tử\s*bác\s*ái|nữ\s*tu|thánh\s*nữ|daughter\s*of\s*charity|sister|mother|woman|mẹ)/i.test(
      titleHaystack
    )
  ) {
    return 'THANH_NU';
  }
  return 'THANH_NAM';
}

export function inferLiturgicalColorForSaint(
  saint: SaintProfile,
  linkedCelebration?: CelebrationRecord | null
): LiturgicalColor {
  if (saint.liturgicalColor) return saint.liturgicalColor;
  if (linkedCelebration?.liturgicalColor) return linkedCelebration.liturgicalColor;
  const common = inferCommonOfSaintsForSaint(saint);
  return COMMON_OF_SAINTS_MASS_TEMPLATES[common]?.defaultColor ?? 'WHITE';
}

export function inferLiturgicalRankForSaint(
  saint: SaintProfile,
  linkedCelebration?: CelebrationRecord | null,
  overrides?: readonly BranchOverrideRecord[],
  branchCode = 'CM'
): string {
  if (saint.liturgicalRankCode) return saint.liturgicalRankCode;
  if (linkedCelebration && Array.isArray(overrides) && overrides.length > 0) {
    const exactOverride =
      overrides.find(
        (ov) => ov.celebrationId === linkedCelebration.id && ov.branchCode === branchCode
      ) ??
      overrides.find(
        (ov) => ov.celebrationId === linkedCelebration.id && ov.branchCode === 'CM'
      ) ??
      overrides.find(
        (ov) => ov.celebrationId === linkedCelebration.id && ov.branchCode === 'VINCENTIAN_FAMILY'
      );
    if (exactOverride?.overrideRankCode) {
      return exactOverride.overrideRankCode;
    }
  }
  if (saint.id === 'saint-vincent-de-paul' || saint.id === 'saint-louise-de-marillac') {
    return 'SOLEMNITY';
  }
  if (linkedCelebration?.baseRankCode) return linkedCelebration.baseRankCode;
  return saint.canonizationRank === 'SAINT' ? 'OBL_MEMORIAL' : 'OPT_MEMORIAL';
}

const RANK_LABELS_FALLBACK: Record<string, { vi: string; en: string }> = {
  SOLEMNITY: { vi: 'Lễ Trọng', en: 'Solemnity' },
  FEAST: { vi: 'Lễ Kính', en: 'Feast' },
  OBL_MEMORIAL: { vi: 'Lễ Nhớ Bắt Buộc', en: 'Obligatory Memorial' },
  OPT_MEMORIAL: { vi: 'Lễ Nhớ Tự Do', en: 'Optional Memorial' },
  MEMORIAL: { vi: 'Lễ Nhớ', en: 'Memorial' },
};

function resolveRankLabel(
  rankCode: string,
  ranks: Record<string, RankRuleRecord> | undefined,
  lang: string
): string {
  const fromCms = ranks?.[rankCode]?.labels;
  if (fromCms) {
    const picked = pickLocalized(fromCms, lang);
    if (picked) return picked;
  }
  const fb = RANK_LABELS_FALLBACK[rankCode];
  if (fb) return lang === 'vi' ? fb.vi : fb.en;
  return lang === 'vi' ? 'Lễ Nhớ' : 'Memorial';
}

function interpolateSaintName(templateText: string, saintName: string): string {
  return templateText.replace(/\{SAINT_NAME\}/g, saintName);
}

function splitCleanParagraphs(raw: string | undefined): string[] {
  if (!raw) return [];
  const plain = isRichHtmlContent(raw) ? richHtmlToPlainText(raw) : raw;
  return plain
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function splitCleanStanzas(raw: string | undefined): string[][] {
  if (!raw) return [];
  const plain = isRichHtmlContent(raw) ? richHtmlToPlainText(raw) : raw;
  return plain
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((stanza) =>
      stanza
        .split('\n')
        .map((ln) => ln.trim())
        .filter(Boolean)
    )
    .filter((lines) => lines.length > 0);
}

function pickLangValue(map: Record<string, string> | undefined, lang: string): string {
  if (!map) return '';
  const direct = (map[lang] ?? '').trim();
  if (direct) return direct;
  const vi = (map.vi ?? '').trim();
  if (vi) return vi;
  const en = (map.en ?? '').trim();
  if (en) return en;
  const first = Object.values(map).find((v) => typeof v === 'string' && v.trim().length > 0);
  return first ? first.trim() : '';
}

function hasAnyCustomMissalContent(missal: SaintMissalProper | undefined): boolean {
  if (!missal) return false;
  const fields = [
    missal.entranceAntiphonByLang,
    missal.collectByLang,
    missal.firstReadingByLang,
    missal.responsorialPsalmByLang,
    missal.secondReadingByLang,
    missal.gospelAcclamationByLang,
    missal.gospelByLang,
    missal.prayerOverOfferingsByLang,
    missal.prefaceByLang,
    missal.communionAntiphonByLang,
    missal.prayerAfterCommunionByLang,
  ];
  return fields.some((map) => Boolean(pickLangValue(map, 'vi')));
}

function makePartFromCustomOrFallback(options: {
  id: string;
  partType: MissalMassPartType;
  label: string;
  customValue?: string;
  customCitation?: string;
  customIntro?: string;
  customPsalmResponse?: string;
  bookPart?: VincentianMissalMassPart;
  commonText?: string;
  commonCitation?: string;
  commonIntro?: string;
  commonPsalmResponse?: string;
  isPsalm?: boolean;
}): UnifiedMissalPartItem | null {
  const {
    id,
    partType,
    label,
    customValue,
    customCitation,
    customIntro,
    customPsalmResponse,
    bookPart,
    commonText,
    commonCitation,
    commonIntro,
    commonPsalmResponse,
    isPsalm,
  } = options;

  const trimmedCustom = (customValue ?? '').trim();
  if (trimmedCustom) {
    const rich = isRichHtmlContent(trimmedCustom) ? sanitizeRichTextHtml(trimmedCustom) : undefined;
    return {
      id,
      partType,
      label,
      citation: customCitation?.trim() || bookPart?.citation || commonCitation || undefined,
      intro: customIntro?.trim() || bookPart?.intro || commonIntro || undefined,
      psalmResponse: isPsalm
        ? customPsalmResponse?.trim() || bookPart?.psalmResponse || commonPsalmResponse || undefined
        : undefined,
      stanzas: isPsalm && !rich ? splitCleanStanzas(trimmedCustom) : undefined,
      paragraphs: !isPsalm && !rich ? splitCleanParagraphs(trimmedCustom) : undefined,
      richHtml: rich,
    };
  }

  if (bookPart) {
    return {
      id,
      partType: bookPart.partType,
      label: bookPart.label || label,
      citation: customCitation?.trim() || bookPart.citation || undefined,
      subtitle: bookPart.subtitle,
      intro: customIntro?.trim() || bookPart.intro || undefined,
      psalmResponse: isPsalm
        ? customPsalmResponse?.trim() || bookPart.psalmResponse || undefined
        : bookPart.psalmResponse,
      stanzas: bookPart.stanzas,
      lines: bookPart.lines,
      paragraphs: bookPart.paragraphs,
    };
  }

  const trimmedCommon = (commonText ?? '').trim();
  if (trimmedCommon) {
    return {
      id,
      partType,
      label,
      citation: customCitation?.trim() || commonCitation || undefined,
      intro: customIntro?.trim() || commonIntro || undefined,
      psalmResponse: isPsalm
        ? customPsalmResponse?.trim() || commonPsalmResponse || undefined
        : undefined,
      stanzas: isPsalm ? splitCleanStanzas(trimmedCommon) : undefined,
      paragraphs: !isPsalm ? splitCleanParagraphs(trimmedCommon) : undefined,
    };
  }

  return null;
}

/**
 * Resolves the linked CelebrationRecord for a SaintProfile (by explicit `celebrationSlug` or `linkedSaintIds`).
 */
export function findLinkedCelebrationForSaint(
  saint: SaintProfile,
  celebrations: readonly CelebrationRecord[]
): CelebrationRecord | null {
  if (saint.celebrationSlug) {
    const bySlug = celebrations.find((c) => c.slug === saint.celebrationSlug);
    if (bySlug) return bySlug;
  }
  return celebrations.find((c) => Array.isArray(c.linkedSaintIds) && c.linkedSaintIds.includes(saint.id)) ?? null;
}

/**
 * Builds the canonical chronological (Jan -> Dec) Vincentian Missal entries strictly from `cms.saints`
 * (ONLY Vincentian Family Saints & Blesseds — never General Roman Calendar saints).
 *
 * Resolution priority per Mass part:
 *   1. Admin-edited proper text on `saint.missal` (supports liturgical rich HTML)
 *   2. Printed verbatim `missal.json` feast matched to this Saint
 *   3. Auto-inherited Common of Saints Mass template (so newly created Saints work immediately!)
 */
export function buildUnifiedVincentianMissalEntries(options: {
  saints: readonly SaintProfile[];
  celebrations: readonly CelebrationRecord[];
  overrides?: readonly BranchOverrideRecord[];
  branchCode?: string;
  ranks?: Record<string, RankRuleRecord>;
  archive?: VincentianMissalArchive | null;
  lang?: string;
}): UnifiedVincentianMissalEntry[] {
  const { saints, celebrations, overrides, branchCode = 'CM', ranks, archive, lang = 'vi' } = options;

  const sortedSaints = [...saints].sort((a, b) => {
    const mA = Number(a.feastMonth) || 13;
    const mB = Number(b.feastMonth) || 13;
    if (mA !== mB) return mA - mB;
    const dA = Number(a.feastDay) || 32;
    const dB = Number(b.feastDay) || 32;
    if (dA !== dB) return dA - dB;
    const nameA = a.translations?.vi?.fullName ?? a.id;
    const nameB = b.translations?.vi?.fullName ?? b.id;
    return nameA.localeCompare(nameB, 'vi');
  });

  return sortedSaints.map((saint) => {
    const linkedCel = findLinkedCelebrationForSaint(saint, celebrations);
    const bookFeast = findMissalFeastBySaint(archive, saint);
    const commonCode = inferCommonOfSaintsForSaint(saint);
    const commonTpl =
      COMMON_OF_SAINTS_MASS_TEMPLATES[commonCode] ?? COMMON_OF_SAINTS_MASS_TEMPLATES.THANH_NAM;

    const viLoc = saint.translations?.vi;
    const displayLoc = pickLocalized(saint.translations, lang) ?? viLoc;
    const viTitle = viLoc?.fullName?.trim() || displayLoc?.fullName?.trim() || saint.id;
    const displayTitle = displayLoc?.fullName?.trim() || viTitle;
    const enTitle = saint.translations?.en?.fullName?.trim();
    const roleSubtitle = displayLoc?.religiousTitle?.trim() || viLoc?.religiousTitle?.trim() || '';

    const feastMonth = Math.min(12, Math.max(1, Number(saint.feastMonth) || 1));
    const feastDay = Math.min(31, Math.max(1, Number(saint.feastDay) || 1));
    const dd = String(feastDay).padStart(2, '0');
    const mm = String(feastMonth).padStart(2, '0');

    const rankCode = inferLiturgicalRankForSaint(saint, linkedCel, overrides, branchCode);
    const rankLabel = resolveRankLabel(rankCode, ranks, lang);
    const liturgicalColor = inferLiturgicalColorForSaint(saint, linkedCel);
    const custom = saint.missal;
    const hasCustom = hasAnyCustomMissalContent(custom);

    const findBookPart = (type: MissalMassPartType): VincentianMissalMassPart | undefined =>
      bookFeast?.massParts?.find((p) => p.partType === type);

    const massParts: UnifiedMissalPartItem[] = [];
    const pushIfPresent = (item: UnifiedMissalPartItem | null) => {
      if (item) massParts.push(item);
    };

    // 1. Ca nhập lễ
    pushIfPresent(
      makePartFromCustomOrFallback({
        id: `${saint.id}-entrance`,
        partType: 'ENTRANCE_ANTIPHON',
        label: lang === 'vi' ? 'Ca nhập lễ' : 'Entrance Antiphon',
        customValue: pickLangValue(custom?.entranceAntiphonByLang, lang),
        customCitation: custom?.entranceAntiphonCitation,
        bookPart: findBookPart('ENTRANCE_ANTIPHON'),
        commonText: commonTpl.entranceAntiphon,
        commonCitation: commonTpl.entranceAntiphonCitation,
      })
    );

    // 2. Kinh Vinh Danh rubric (for Solemnity / Feast or if present in Missal book)
    const bookGloria = findBookPart('GLORIA_RUBRIC');
    if (bookGloria) {
      massParts.push({
        id: `${saint.id}-gloria`,
        partType: 'GLORIA_RUBRIC',
        label: bookGloria.label,
        paragraphs: bookGloria.paragraphs,
      });
    } else if (rankCode === 'SOLEMNITY' || rankCode === 'FEAST') {
      massParts.push({
        id: `${saint.id}-gloria`,
        partType: 'GLORIA_RUBRIC',
        label: lang === 'vi' ? 'Đọc kinh Vinh Danh.' : 'The Gloria is said.',
      });
    }

    // 3. Lời nguyện nhập lễ
    const properEnCollect =
      lang === 'en'
        ? custom?.collectByLang?.en?.trim() ||
          getVincentianProperEnBySaintId(saint.id)?.concludingPrayerEn
        : undefined;
    pushIfPresent(
      makePartFromCustomOrFallback({
        id: `${saint.id}-collect`,
        partType: 'COLLECT',
        label: lang === 'vi' ? 'Lời nguyện nhập lễ' : 'Collect',
        customValue:
          lang === 'en'
            ? properEnCollect || pickLangValue(custom?.collectByLang, lang)
            : pickLangValue(custom?.collectByLang, lang),
        bookPart: findBookPart('COLLECT'),
        commonText: interpolateSaintName(commonTpl.collect, viTitle),
      })
    );

    // 4. Bài đọc I
    pushIfPresent(
      makePartFromCustomOrFallback({
        id: `${saint.id}-reading-1`,
        partType: 'FIRST_READING',
        label: lang === 'vi' ? 'Bài đọc I' : 'First Reading',
        customValue: pickLangValue(custom?.firstReadingByLang, lang),
        customCitation: custom?.firstReadingCitation,
        customIntro: pickLangValue(custom?.firstReadingIntroByLang, lang),
        bookPart: findBookPart('FIRST_READING'),
        commonText: commonTpl.firstReading,
        commonCitation: commonTpl.firstReadingCitation,
        commonIntro: commonTpl.firstReadingIntro,
      })
    );

    // 5. Đáp ca
    pushIfPresent(
      makePartFromCustomOrFallback({
        id: `${saint.id}-psalm`,
        partType: 'RESPONSORIAL_PSALM',
        label: lang === 'vi' ? 'Đáp ca' : 'Responsorial Psalm',
        customValue: pickLangValue(custom?.responsorialPsalmByLang, lang),
        customCitation: custom?.responsorialPsalmCitation,
        customPsalmResponse: pickLangValue(custom?.responsorialPsalmResponseByLang, lang),
        bookPart: findBookPart('RESPONSORIAL_PSALM'),
        commonText: commonTpl.responsorialPsalm,
        commonCitation: commonTpl.responsorialPsalmCitation,
        commonPsalmResponse: commonTpl.responsorialPsalmResponse,
        isPsalm: true,
      })
    );

    // 6. Bài đọc II (optional — only when present in Admin or printed Missal)
    const customSecondReading = pickLangValue(custom?.secondReadingByLang, lang);
    const bookSecondReading = findBookPart('SECOND_READING');
    if (customSecondReading || bookSecondReading) {
      pushIfPresent(
        makePartFromCustomOrFallback({
          id: `${saint.id}-reading-2`,
          partType: 'SECOND_READING',
          label: lang === 'vi' ? 'Bài đọc II' : 'Second Reading',
          customValue: customSecondReading,
          customCitation: custom?.secondReadingCitation,
          customIntro: pickLangValue(custom?.secondReadingIntroByLang, lang),
          bookPart: bookSecondReading,
        })
      );
    }

    // 7. Tung hô Tin Mừng
    pushIfPresent(
      makePartFromCustomOrFallback({
        id: `${saint.id}-acclamation`,
        partType: 'GOSPEL_ACCLAMATION',
        label: lang === 'vi' ? 'Tung hô Tin Mừng' : 'Gospel Acclamation',
        customValue: pickLangValue(custom?.gospelAcclamationByLang, lang),
        customCitation: custom?.gospelAcclamationCitation,
        bookPart: findBookPart('GOSPEL_ACCLAMATION'),
        commonText: commonTpl.gospelAcclamation,
        commonCitation: commonTpl.gospelAcclamationCitation,
      })
    );

    // 8. Bài Tin Mừng
    pushIfPresent(
      makePartFromCustomOrFallback({
        id: `${saint.id}-gospel`,
        partType: 'GOSPEL',
        label: lang === 'vi' ? 'Bài Tin Mừng' : 'Gospel',
        customValue: pickLangValue(custom?.gospelByLang, lang),
        customCitation: custom?.gospelCitation,
        customIntro: pickLangValue(custom?.gospelIntroByLang, lang),
        bookPart: findBookPart('GOSPEL'),
        commonText: commonTpl.gospel,
        commonCitation: commonTpl.gospelCitation,
        commonIntro: commonTpl.gospelIntro,
      })
    );

    // 9. Kinh Tin Kính rubric (when Solemnity or in printed Missal)
    const bookCredo = findBookPart('CREDO_RUBRIC');
    if (bookCredo) {
      massParts.push({
        id: `${saint.id}-credo`,
        partType: 'CREDO_RUBRIC',
        label: bookCredo.label,
        paragraphs: bookCredo.paragraphs,
      });
    } else if (rankCode === 'SOLEMNITY') {
      massParts.push({
        id: `${saint.id}-credo`,
        partType: 'CREDO_RUBRIC',
        label: lang === 'vi' ? 'Đọc kinh Tin Kính.' : 'The Creed is said.',
      });
    }

    // 10. Lời nguyện tiến lễ
    pushIfPresent(
      makePartFromCustomOrFallback({
        id: `${saint.id}-offerings`,
        partType: 'PRAYER_OVER_OFFERINGS',
        label: lang === 'vi' ? 'Lời nguyện tiến lễ' : 'Prayer over the Offerings',
        customValue: pickLangValue(custom?.prayerOverOfferingsByLang, lang),
        bookPart: findBookPart('PRAYER_OVER_OFFERINGS'),
        commonText: interpolateSaintName(commonTpl.prayerOverOfferings, viTitle),
      })
    );

    // 11. Kinh Tiền Tụng (if present in Admin or printed Missal)
    const customPreface = pickLangValue(custom?.prefaceByLang, lang);
    const bookPreface = findBookPart('PREFACE');
    if (customPreface || bookPreface) {
      const prefaceTitle =
        pickLangValue(custom?.prefaceTitleByLang, lang) ||
        bookPreface?.label ||
        (lang === 'vi' ? 'Kinh Tiền Tụng' : 'Preface');
      pushIfPresent(
        makePartFromCustomOrFallback({
          id: `${saint.id}-preface`,
          partType: 'PREFACE',
          label: prefaceTitle,
          customValue: customPreface,
          bookPart: bookPreface,
        })
      );
    }

    // 12. Ca hiệp lễ
    pushIfPresent(
      makePartFromCustomOrFallback({
        id: `${saint.id}-communion-ant`,
        partType: 'COMMUNION_ANTIPHON',
        label: lang === 'vi' ? 'Ca hiệp lễ' : 'Communion Antiphon',
        customValue: pickLangValue(custom?.communionAntiphonByLang, lang),
        customCitation: custom?.communionAntiphonCitation,
        bookPart: findBookPart('COMMUNION_ANTIPHON'),
        commonText: commonTpl.communionAntiphon,
        commonCitation: commonTpl.communionAntiphonCitation,
      })
    );

    // 13. Lời nguyện hiệp lễ
    pushIfPresent(
      makePartFromCustomOrFallback({
        id: `${saint.id}-after-communion`,
        partType: 'PRAYER_AFTER_COMMUNION',
        label: lang === 'vi' ? 'Lời nguyện hiệp lễ' : 'Prayer after Communion',
        customValue: pickLangValue(custom?.prayerAfterCommunionByLang, lang),
        bookPart: findBookPart('PRAYER_AFTER_COMMUNION'),
        commonText: interpolateSaintName(commonTpl.prayerAfterCommunion, viTitle),
      })
    );

    // 14. Phép Lành Trọng Thể (if present in printed Missal)
    const bookBlessing = findBookPart('SOLEMN_BLESSING');
    if (bookBlessing) {
      massParts.push({
        id: `${saint.id}-blessing`,
        partType: 'SOLEMN_BLESSING',
        label: bookBlessing.label,
        lines: bookBlessing.lines,
        paragraphs: bookBlessing.paragraphs,
      });
    }

    const dataSource: UnifiedVincentianMissalEntry['dataSource'] = hasCustom
      ? 'PROPER_CMS'
      : bookFeast
        ? 'MISSAL_BOOK'
        : 'COMMON_FALLBACK';

    return {
      saintId: saint.id,
      routeSlug: getSaintRouteSlug(saint, lang),
      celebrationSlug: linkedCel?.slug ?? saint.celebrationSlug,
      feastMonth,
      feastDay,
      ddmm: `${dd}/${mm}`,
      mmdd: `${mm}-${dd}`,
      vietnameseTitle: viTitle,
      displayTitle,
      internationalTitle: enTitle && enTitle !== displayTitle ? enTitle : undefined,
      roleSubtitle,
      branchCode: saint.branchCode,
      canonizationRank: saint.canonizationRank,
      rankCode,
      rankLabel,
      liturgicalColor,
      commonCode,
      commonLabel:
        lang === 'vi'
          ? COMMON_OF_SAINTS_LABEL_MAP[commonCode] ?? commonTpl.labelVi
          : commonTpl.labelEn,
      dataSource,
      massParts,
      appendix: bookFeast?.appendix,
      saint,
    };
  });
}

/**
 * Finds the best default Missal entry for a given date:
 * 1. Matches any active celebration's `linkedSaintIds` first (handles moved/commemorated feasts).
 * 2. Matches exact month/day (`MM-DD`) in the Vincentian Saints catalog.
 * 3. Returns `null` if today has no Vincentian Saint feast (caller can default to St. Vincent de Paul or first entry).
 */
export function findTodayVincentianMissalEntry(
  entries: readonly UnifiedVincentianMissalEntry[],
  localDateISO: string,
  activeLinkedSaintIds?: readonly string[] | null
): UnifiedVincentianMissalEntry | null {
  if (entries.length === 0) return null;

  if (Array.isArray(activeLinkedSaintIds)) {
    for (const id of activeLinkedSaintIds) {
      const hit = entries.find((e) => e.saintId === id);
      if (hit) return hit;
    }
  }

  const parts = (localDateISO ?? '').split('-');
  if (parts.length === 3) {
    const month = Number(parts[1]);
    const day = Number(parts[2]);
    if (Number.isInteger(month) && Number.isInteger(day)) {
      const exact = entries.find((e) => e.feastMonth === month && e.feastDay === day);
      if (exact) return exact;
    }
  }

  return null;
}

/**
 * Resolves a Missal entry from ANY localized saint slug, celebrationSlug, saintId, or `MM-DD`.
 */
export function findMissalEntryBySlug(
  entries: readonly UnifiedVincentianMissalEntry[],
  rawSlug: string | null | undefined
): UnifiedVincentianMissalEntry | null {
  if (!rawSlug || entries.length === 0) return null;
  const norm = toSlug(rawSlug);
  if (!norm) return null;

  const direct = entries.find(
    (e) =>
      toSlug(e.routeSlug) === norm ||
      toSlug(e.saintId) === norm ||
      toSlug(e.saint.slug) === norm ||
      (e.celebrationSlug && toSlug(e.celebrationSlug) === norm) ||
      e.mmdd === rawSlug.trim()
  );
  if (direct) return direct;

  // Cross-language lookup across all canonical slugs of each saint
  const langs = ['vi', 'en', 'fr', 'es', 'it', 'la'] as const;
  for (const entry of entries) {
    for (const lc of langs) {
      if (getSaintRouteSlug(entry.saint, lc) === norm) {
        return entry;
      }
    }
  }
  return null;
}

/**
 * Builds an editable `SaintMissalProper` populated from a Common of Saints template
 * (useful for the 1-click "Nạp mẫu từ Phần Chung" action in Admin Tab 3).
 */
export function buildMissalDraftFromCommon(
  commonCode: CommonOfSaintsCode,
  saintName: string,
  lang: 'vi' | 'en' = 'vi'
): SaintMissalProper {
  const tpl =
    COMMON_OF_SAINTS_MASS_TEMPLATES[commonCode] ?? COMMON_OF_SAINTS_MASS_TEMPLATES.THANH_NAM;
  const safeName = saintName.trim() || 'vị Thánh';
  return {
    commonFallback: commonCode,
    entranceAntiphonCitation: tpl.entranceAntiphonCitation,
    entranceAntiphonByLang: { [lang]: tpl.entranceAntiphon },
    collectByLang: { [lang]: interpolateSaintName(tpl.collect, safeName) },
    firstReadingCitation: tpl.firstReadingCitation,
    firstReadingIntroByLang: { [lang]: tpl.firstReadingIntro },
    firstReadingByLang: { [lang]: tpl.firstReading },
    responsorialPsalmCitation: tpl.responsorialPsalmCitation,
    responsorialPsalmResponseByLang: { [lang]: tpl.responsorialPsalmResponse },
    responsorialPsalmByLang: { [lang]: tpl.responsorialPsalm },
    gospelAcclamationCitation: tpl.gospelAcclamationCitation,
    gospelAcclamationByLang: { [lang]: tpl.gospelAcclamation },
    gospelCitation: tpl.gospelCitation,
    gospelIntroByLang: { [lang]: tpl.gospelIntro },
    gospelByLang: { [lang]: tpl.gospel },
    prayerOverOfferingsByLang: { [lang]: interpolateSaintName(tpl.prayerOverOfferings, safeName) },
    communionAntiphonCitation: tpl.communionAntiphonCitation,
    communionAntiphonByLang: { [lang]: tpl.communionAntiphon },
    prayerAfterCommunionByLang: {
      [lang]: interpolateSaintName(tpl.prayerAfterCommunion, safeName),
    },
  };
}

/**
 * Reads existing `hourSlotOverrides` for a saint's linked celebration so Admin Tab 2
 * always shows previously entered Liturgy of the Hours overrides seamlessly.
 */
export function extractSaintLiturgyHoursFromCms(
  saint: SaintProfile,
  celebrations: readonly CelebrationRecord[],
  hourSlotOverrides?: HourSlotOverridesBundle
): SaintLiturgyHoursProper {
  const own = saint.liturgyHours ?? {};
  const linkedCel = findLinkedCelebrationForSaint(saint, celebrations);
  const celSlug = linkedCel?.slug ?? saint.celebrationSlug;
  const layer: LayerHoursSlotMap | undefined = celSlug
    ? hourSlotOverrides?.[makeVincentianLayerKey(celSlug)]
    : undefined;

  if (!layer) return own;

  return {
    invitatoryAntiphonByLang:
      own.invitatoryAntiphonByLang ??
      layer.MORNING_PRAYER?.slot_invitatory?.textByLang ??
      layer.OFFICE_OF_READINGS?.slot_invitatory?.textByLang,
    hymnByLang:
      own.hymnByLang ??
      layer.MORNING_PRAYER?.slot_hymn?.textByLang ??
      layer.EVENING_PRAYER_2?.slot_hymn?.textByLang,
    morningAntiphonByLang:
      own.morningAntiphonByLang ?? layer.MORNING_PRAYER?.slot_gospel_canticle?.textByLang,
    eveningAntiphonByLang:
      own.eveningAntiphonByLang ?? layer.EVENING_PRAYER_2?.slot_gospel_canticle?.textByLang,
    reading2Citation:
      own.reading2Citation ?? layer.OFFICE_OF_READINGS?.slot_reading_2?.citation,
    reading2ByLang:
      own.reading2ByLang ?? layer.OFFICE_OF_READINGS?.slot_reading_2?.textByLang,
    responsory2ByLang:
      own.responsory2ByLang ?? layer.OFFICE_OF_READINGS?.slot_responsory_2?.textByLang,
    intercessionsByLang:
      own.intercessionsByLang ??
      layer.MORNING_PRAYER?.slot_intercessions?.textByLang ??
      layer.EVENING_PRAYER_2?.slot_intercessions?.textByLang,
    collectByLang:
      own.collectByLang ??
      layer.MORNING_PRAYER?.slot_prayer?.textByLang ??
      layer.OFFICE_OF_READINGS?.slot_prayer?.textByLang ??
      layer.EVENING_PRAYER_2?.slot_prayer?.textByLang,
  };
}

function cleanLangMap(map: Record<string, string> | undefined): Record<string, string> | undefined {
  if (!map) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(map)) {
    const trimmed = (v ?? '').trim();
    if (trimmed) {
      out[k] = isRichHtmlContent(trimmed) ? sanitizeRichTextHtml(trimmed) : trimmed;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function buildMassReadingsFromSaintMissal(
  saint: SaintProfile,
  celSlug: string
): MassReadingItem[] | null {
  const missal = saint.missal;
  if (!missal || !hasAnyCustomMissalContent(missal)) return null;

  const items: MassReadingItem[] = [];
  const makeBlocks = (
    textByLang: Record<string, string> | undefined,
    blockType: StructuredLiturgyBlock['type']
  ): Record<string, StructuredLiturgyBlock[]> => {
    const out: Record<string, StructuredLiturgyBlock[]> = {};
    if (!textByLang) return out;
    for (const [langCode, raw] of Object.entries(textByLang)) {
      const trimmed = (raw ?? '').trim();
      if (!trimmed) continue;
      if (isRichHtmlContent(trimmed)) {
        out[langCode] = [{ type: blockType, html: sanitizeRichTextHtml(trimmed) }];
      } else if (blockType === 'verse') {
        const stanzas = splitCleanStanzas(trimmed);
        out[langCode] = stanzas.map((lines, idx) => ({
          type: 'verse',
          stanza: idx + 1,
          lines,
        }));
      } else {
        const paras = splitCleanParagraphs(trimmed);
        out[langCode] = paras.map((text) => ({ type: blockType, text }));
      }
    }
    return out;
  };

  if (missal.entranceAntiphonByLang && Object.keys(missal.entranceAntiphonByLang).length > 0) {
    items.push({
      id: `${celSlug}-entrance`,
      partType: 'ENTRANCE_ANTIPHON',
      labelByLang: { vi: 'Ca nhập lễ', en: 'Entrance Antiphon' },
      citationByLang: { vi: missal.entranceAntiphonCitation ?? '' },
      blocksByLang: makeBlocks(missal.entranceAntiphonByLang, 'antiphon'),
    });
  }
  if (missal.firstReadingByLang && Object.keys(missal.firstReadingByLang).length > 0) {
    items.push({
      id: `${celSlug}-reading-1`,
      partType: 'FIRST_READING',
      labelByLang: { vi: 'Bài đọc I', en: 'First Reading' },
      citationByLang: { vi: missal.firstReadingCitation ?? '' },
      rubricIntroByLang: missal.firstReadingIntroByLang,
      blocksByLang: makeBlocks(missal.firstReadingByLang, 'paragraph'),
    });
  }
  if (missal.responsorialPsalmByLang && Object.keys(missal.responsorialPsalmByLang).length > 0) {
    items.push({
      id: `${celSlug}-psalm`,
      partType: 'RESPONSORIAL_PSALM',
      labelByLang: { vi: 'Đáp ca', en: 'Responsorial Psalm' },
      citationByLang: { vi: missal.responsorialPsalmCitation ?? '' },
      psalmResponseByLang: missal.responsorialPsalmResponseByLang,
      blocksByLang: makeBlocks(missal.responsorialPsalmByLang, 'verse'),
    });
  }
  if (missal.secondReadingByLang && Object.keys(missal.secondReadingByLang).length > 0) {
    items.push({
      id: `${celSlug}-reading-2`,
      partType: 'SECOND_READING',
      labelByLang: { vi: 'Bài đọc II', en: 'Second Reading' },
      citationByLang: { vi: missal.secondReadingCitation ?? '' },
      rubricIntroByLang: missal.secondReadingIntroByLang,
      blocksByLang: makeBlocks(missal.secondReadingByLang, 'paragraph'),
    });
  }
  if (missal.gospelAcclamationByLang && Object.keys(missal.gospelAcclamationByLang).length > 0) {
    const viAcc = pickLangValue(missal.gospelAcclamationByLang, 'vi');
    items.push({
      id: `${celSlug}-acclamation`,
      partType: 'GOSPEL_ACCLAMATION',
      labelByLang: { vi: 'Tung hô Tin Mừng', en: 'Gospel Acclamation' },
      citationByLang: { vi: missal.gospelAcclamationCitation ?? '' },
      acclamationVerseByLang: { vi: richHtmlToPlainText(viAcc) },
      blocksByLang: makeBlocks(missal.gospelAcclamationByLang, 'paragraph'),
    });
  }
  if (missal.gospelByLang && Object.keys(missal.gospelByLang).length > 0) {
    items.push({
      id: `${celSlug}-gospel`,
      partType: 'GOSPEL',
      labelByLang: { vi: 'Bài Tin Mừng', en: 'Gospel' },
      citationByLang: { vi: missal.gospelCitation ?? '' },
      rubricIntroByLang: missal.gospelIntroByLang,
      blocksByLang: makeBlocks(missal.gospelByLang, 'paragraph'),
    });
  }

  return items.length > 0 ? items : null;
}

/**
 * 3-Way Single Source of Truth Upsert (Create or Update):
 * Atomically updates a VincentianSaintRecord across:
 *   1. Heritage (`cms.saints`)
 *   2. Liturgy of the Hours (`cms.celebrations`, `cms.celebrationCommonRefs`, `cms.hourSlotOverrides`)
 *   3. Vincentian Missal (`saint.missal` + `cms.massContent`)
 */
export function upsertUnifiedVincentianSaintInCms(
  prev: PersistentCmsState,
  rawRecord: VincentianSaintRecord
): PersistentCmsState {
  const safeDay = Math.min(31, Math.max(1, Number(rawRecord.feastDay) || 1));
  const safeMonth = Math.min(12, Math.max(1, Number(rawRecord.feastMonth) || 1));

  // Find existing linked CelebrationRecord if any
  const existingSaint = prev.saints.find((s) => s.id === rawRecord.id);
  const existingCel = findLinkedCelebrationForSaint(
    { ...existingSaint, ...rawRecord } as SaintProfile,
    prev.celebrations
  );

  const commonCode = inferCommonOfSaintsForSaint(rawRecord);
  const rankCode = rawRecord.liturgicalRankCode || existingCel?.baseRankCode || inferLiturgicalRankForSaint(rawRecord, existingCel);
  const liturgicalColor =
    rawRecord.liturgicalColor ||
    existingCel?.liturgicalColor ||
    inferLiturgicalColorForSaint(rawRecord, existingCel);

  const viName =
    rawRecord.translations?.vi?.fullName?.trim() ||
    rawRecord.translations?.en?.fullName?.trim() ||
    rawRecord.id;
  const enName = rawRecord.translations?.en?.fullName?.trim() || viName;
  const viSubtitle = rawRecord.translations?.vi?.religiousTitle?.trim() || '';
  const enSubtitle = rawRecord.translations?.en?.religiousTitle?.trim() || viSubtitle;

  const targetCelSlug =
    existingCel?.slug ||
    rawRecord.celebrationSlug?.trim() ||
    toSlug(rawRecord.slug || viName || rawRecord.id) ||
    `cel-${rawRecord.id}`;

  const normalizedRecord: VincentianSaintRecord = {
    ...rawRecord,
    feastDay: safeDay,
    feastMonth: safeMonth,
    celebrationSlug: targetCelSlug,
    liturgicalRankCode: rankCode,
    liturgicalColor,
    commonOfSaints: commonCode,
    missal: rawRecord.missal
      ? {
          ...rawRecord.missal,
          commonFallback: rawRecord.missal.commonFallback ?? commonCode,
        }
      : { commonFallback: commonCode },
  };

  // 1. Upsert in Heritage (`cms.saints`)
  const saintExists = prev.saints.some((s) => s.id === normalizedRecord.id);
  const nextSaints = saintExists
    ? prev.saints.map((s) => (s.id === normalizedRecord.id ? normalizedRecord : s))
    : [normalizedRecord, ...prev.saints];

  // 2. Sync CelebrationRecord in Liturgy of the Hours (`cms.celebrations`)
  let nextCelebrations: CelebrationRecord[];
  const celebrationIdToUntombstone: string[] = [];
  if (existingCel) {
    const isGroupCelebration = existingCel.linkedSaintIds.length > 1;
    nextCelebrations = prev.celebrations.map((cel) => {
      if (cel.id !== existingCel.id) return cel;
      const mergedLinked = cel.linkedSaintIds.includes(normalizedRecord.id)
        ? cel.linkedSaintIds
        : [...cel.linkedSaintIds, normalizedRecord.id];
      return {
        ...cel,
        fixedMonth: safeMonth,
        fixedDay: safeDay,
        baseRankCode: rankCode,
        liturgicalColor,
        linkedSaintIds: mergedLinked,
        translations: isGroupCelebration
          ? cel.translations
          : {
              ...cel.translations,
              vi: {
                ...(cel.translations.vi ?? { title: viName }),
                title: viName,
                ...(viSubtitle ? { subtitle: viSubtitle } : {}),
              },
              en: {
                ...(cel.translations.en ?? { title: enName }),
                title: enName,
                ...(enSubtitle ? { subtitle: enSubtitle } : {}),
              },
            },
      };
    });
    celebrationIdToUntombstone.push(existingCel.id);
  } else {
    const newCelId = `cel-${toSlug(normalizedRecord.id) || Date.now()}`;
    const newCelebration: CelebrationRecord = {
      id: newCelId,
      slug: targetCelSlug,
      calendarScope: 'VINCENTIAN_FAMILY',
      celebrationType: 'FIXED_DATE',
      fixedMonth: safeMonth,
      fixedDay: safeDay,
      baseRankCode: rankCode,
      liturgicalColor,
      linkedSaintIds: [normalizedRecord.id],
      translations: {
        vi: {
          title: viName,
          subtitle: viSubtitle || undefined,
        },
        en: {
          title: enName,
          subtitle: enSubtitle || undefined,
        },
      },
    };
    nextCelebrations = [...prev.celebrations, newCelebration];
    celebrationIdToUntombstone.push(newCelId);
  }

  // 3. Sync Common of Saints reference
  const nextCommonRefs: Record<string, CommonOfSaintsCode> = {
    ...(prev.celebrationCommonRefs ?? {}),
    [targetCelSlug]: commonCode,
  };

  // 4. Sync Proper Liturgy of the Hours slots (`cms.hourSlotOverrides`)
  const layerKey = makeVincentianLayerKey(targetCelSlug);
  const nextSlotOverrides: HourSlotOverridesBundle = {
    ...(prev.hourSlotOverrides ?? {}),
  };
  if (normalizedRecord.liturgyHours) {
    const lh = normalizedRecord.liturgyHours;
    const prevLayer: LayerHoursSlotMap = { ...(nextSlotOverrides[layerKey] ?? {}) };
    const setHourSlot = (
      hour: LiturgicalHourType,
      slotId: keyof NonNullable<LayerHoursSlotMap[LiturgicalHourType]>,
      langMap: Record<string, string> | undefined,
      citation?: string
    ) => {
      const cleaned = cleanLangMap(langMap);
      const existingHour = { ...(prevLayer[hour] ?? {}) };
      if (cleaned) {
        existingHour[slotId] = {
          ...(existingHour[slotId] ?? {}),
          textByLang: cleaned,
          ...(citation?.trim() ? { citation: citation.trim() } : {}),
        };
        prevLayer[hour] = existingHour;
      } else if (existingHour[slotId]) {
        delete existingHour[slotId];
        if (Object.keys(existingHour).length === 0) {
          delete prevLayer[hour];
        } else {
          prevLayer[hour] = existingHour;
        }
      }
    };

    // Invitatory antiphon -> Morning Prayer & Office of Readings
    setHourSlot('MORNING_PRAYER', 'slot_invitatory', lh.invitatoryAntiphonByLang);
    setHourSlot('OFFICE_OF_READINGS', 'slot_invitatory', lh.invitatoryAntiphonByLang);
    // Hymn -> Morning & Evening
    setHourSlot('MORNING_PRAYER', 'slot_hymn', lh.hymnByLang);
    setHourSlot('EVENING_PRAYER_2', 'slot_hymn', lh.hymnByLang);
    // Gospel Canticle antiphons
    setHourSlot('MORNING_PRAYER', 'slot_gospel_canticle', lh.morningAntiphonByLang);
    setHourSlot('EVENING_PRAYER_2', 'slot_gospel_canticle', lh.eveningAntiphonByLang);
    // Office of Readings Reading II & Responsory II
    setHourSlot('OFFICE_OF_READINGS', 'slot_reading_2', lh.reading2ByLang, lh.reading2Citation);
    setHourSlot('OFFICE_OF_READINGS', 'slot_responsory_2', lh.responsory2ByLang);
    // Intercessions
    setHourSlot('MORNING_PRAYER', 'slot_intercessions', lh.intercessionsByLang);
    setHourSlot('EVENING_PRAYER_2', 'slot_intercessions', lh.intercessionsByLang);
    // Collect across all daytime hours + Office of Readings
    for (const hr of [
      'OFFICE_OF_READINGS',
      'MORNING_PRAYER',
      'MIDDAY_TERCE',
      'MIDDAY_SEXT',
      'MIDDAY_NONE',
      'EVENING_PRAYER_2',
    ] as LiturgicalHourType[]) {
      setHourSlot(hr, 'slot_prayer', lh.collectByLang);
    }

    if (Object.keys(prevLayer).length > 0) {
      nextSlotOverrides[layerKey] = prevLayer;
    } else {
      delete nextSlotOverrides[layerKey];
    }
  }

  // 5. Sync custom Missal readings into `cms.massContent` for Daily Mass Readings alignment
  const nextMassContent = { ...prev.massContent };
  const customMassReadings = buildMassReadingsFromSaintMissal(normalizedRecord, targetCelSlug);
  if (customMassReadings) {
    nextMassContent[targetCelSlug] = customMassReadings;
  }

  return {
    ...prev,
    isInitialized: true,
    deletedIds: removeDeletedIds(prev.deletedIds, [
      normalizedRecord.id,
      ...celebrationIdToUntombstone,
      makeMassDeletionId(targetCelSlug),
    ]),
    saints: nextSaints,
    celebrations: nextCelebrations,
    celebrationCommonRefs: nextCommonRefs,
    hourSlotOverrides: nextSlotOverrides,
    massContent: nextMassContent,
  };
}

/**
 * 3-Way Cascading Delete:
 * Removes a Vincentian Saint/Blessed cleanly from:
 *   1. Heritage (`cms.saints`)
 *   2. Liturgy of the Hours (`cms.celebrations`, `cms.overrides`, `cms.hourSlotOverrides`, `cms.hoursContent`, `cms.celebrationCommonRefs`)
 *   3. Vincentian Missal (`cms.massContent` & unified Missal catalog)
 * Preserves shared group celebrations when other sibling saints still exist.
 */
export function deleteUnifiedVincentianSaintFromCms(
  prev: PersistentCmsState,
  saintId: string
): PersistentCmsState {
  const safeId = saintId.trim();
  if (!safeId) return prev;

  const targetSaint = prev.saints.find((s) => s.id === safeId);
  const nextSaints = prev.saints.filter((s) => s.id !== safeId);

  const idsToTombstone: string[] = [safeId];
  const removedCelIds = new Set<string>();
  const removedCelSlugs = new Set<string>();

  const nextCelebrations: CelebrationRecord[] = [];
  for (const cel of prev.celebrations) {
    const linkedBySaintId = Array.isArray(cel.linkedSaintIds) && cel.linkedSaintIds.includes(safeId);
    const linkedBySlug =
      Boolean(targetSaint?.celebrationSlug) &&
      cel.slug === targetSaint?.celebrationSlug &&
      (!cel.linkedSaintIds || cel.linkedSaintIds.length === 0);

    if (!linkedBySaintId && !linkedBySlug) {
      nextCelebrations.push(cel);
      continue;
    }

    const remainingLinked = (cel.linkedSaintIds ?? []).filter((id) => id !== safeId);
    if (remainingLinked.length > 0) {
      // Group celebration with surviving sibling saints -> unlink only the deleted saint
      nextCelebrations.push({
        ...cel,
        linkedSaintIds: remainingLinked,
      });
    } else {
      // Exclusive celebration -> cascade delete cleanly with zero orphans
      removedCelIds.add(cel.id);
      removedCelSlugs.add(cel.slug);
      idsToTombstone.push(cel.id);
      idsToTombstone.push(makeMassDeletionId(cel.slug));
    }
  }

  // Cascade delete BranchOverrides targeting removed celebrations
  const nextOverrides = prev.overrides.filter((ov) => {
    if (removedCelIds.has(ov.celebrationId)) {
      idsToTombstone.push(ov.id);
      return false;
    }
    return true;
  });

  // Cascade delete HoursContent, HourSlotOverrides, CommonRefs, MassContent for removed celebrations
  const nextHoursContent = { ...prev.hoursContent };
  const nextHourSlotOverrides = { ...(prev.hourSlotOverrides ?? {}) };
  const nextCommonRefs = { ...(prev.celebrationCommonRefs ?? {}) };
  const nextMassContent = { ...prev.massContent };

  for (const slug of removedCelSlugs) {
    delete nextHoursContent[slug];
    delete nextHourSlotOverrides[makeVincentianLayerKey(slug)];
    delete nextCommonRefs[slug];
    delete nextMassContent[slug];
  }

  return {
    ...prev,
    isInitialized: true,
    deletedIds: addDeletedIds(prev.deletedIds, idsToTombstone),
    saints: nextSaints,
    celebrations: nextCelebrations,
    overrides: nextOverrides,
    hoursContent: nextHoursContent,
    hourSlotOverrides: nextHourSlotOverrides,
    celebrationCommonRefs: nextCommonRefs,
    massContent: nextMassContent,
  };
}
