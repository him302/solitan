import type { PuffEvent } from './messages';

/**
 * Hindi copy for every Puff line. Same tone rules as English: warm, honest, never
 * guilt or pressure. Kept in Devanagari with common English loanwords where that is how
 * people actually talk about salons and queues ("queue", "salon", "service").
 */
export const PUFF_MESSAGES_HI: Readonly<Record<PuffEvent, string>> = {
  'customer.welcome': 'नमस्ते! मैं Puff हूँ। चलिए आपके लिए बढ़िया salon ढूँढते हैं!',
  'customer.searching': 'आपके पास अच्छे salons ढूँढ रहा हूँ...',
  'customer.no_results': 'हम्म... पास में कोई salon नहीं मिला। location बदलकर देखिए।',
  'customer.salon_selected': 'बढ़िया चुनाव! चलिए इनकी services देखते हैं।',
  'customer.queue_joined': 'आप queue में आ गए! मैं आपको अपडेट देता रहूँगा।',
  'customer.waiting': 'आराम कीजिए! आपकी बारी पास आ रही है।',
  'customer.position_updated': 'आप आगे बढ़ रहे हैं!',
  'customer.turn_approaching': 'लगभग आपकी बारी है! तैयार हो जाइए।',
  'customer.token_called': 'आपकी बारी आ गई! salon पहुँचिए।',
  'customer.appointment_confirmed': 'आपका appointment पक्का हो गया!',
  'customer.service_completed': 'शानदार लग रहे हैं! उम्मीद है आपको अच्छा लगा।',
  'customer.service_started': 'आपकी service शुरू हो गई है। आराम से बैठिए!',
  'customer.appointment_cancelled': 'यह appointment रद्द हो गया। हम कोई और समय ढूँढ लेंगे!',
  'customer.back_online': 'आप फिर से online हैं। सब कुछ अपडेट है।',
  'customer.error': 'अरे! कुछ गड़बड़ हो गई। चलिए फिर से कोशिश करते हैं।',
  'customer.offline': 'आप offline हैं। internet लौटते ही मैं फिर जुड़ जाऊँगा।',
  'owner.dashboard_welcome': 'नमस्ते! आज का दिन बढ़िया बनाते हैं।',
  'owner.new_queue_entry': 'एक नया ग्राहक अभी जुड़ा है!',
  'owner.queue_empty': 'आपकी queue खाली है। सब काम पूरा!',
  'owner.customer_waiting': 'कोई इंतज़ार कर रहा है। अपनी queue देखिए।',
  'owner.service_completed': 'एक और खुश ग्राहक!',
  'staff.task_assigned': 'आपको एक ग्राहक सौंपा गया है।',
  'owner.salon_closed': 'आपका salon अभी बंद है। कल मिलते हैं!',
  'owner.business_insights': 'देखिए आपका salon कैसा चल रहा है।',
  'admin.directory_empty': 'इस view में कोई salon नहीं है।',
  'admin.no_pending': 'कोई salon verification का इंतज़ार नहीं कर रहा।',
  'admin.salon_verified': 'Salon approve हो गया और अब live है।',
  'admin.complaints_empty': 'यहाँ कोई शिकायत नहीं। सब ठीक है।',
  'admin.loading': 'Console लोड हो रहा है...',
  'admin.action_success': 'हो गया।',
  'admin.error': 'कुछ गड़बड़ हो गई। फिर से कोशिश करें।',
};
