/** Internal only. Caller supplies one stored team and a committee-approved template. */
function sendOfficialMail_(team, render) {
  var sender = 'lbbmuallimin@gmail.com';
  if (Session.getEffectiveUser().getEmail().toLowerCase() !== sender) throw Error('Wrong sender');
  if (!team || !team.id || !team.schoolName || team.regCode === 'LBB27-SD-8S1P-UQRD' ||
      team.isTesting || team.isTest || /\b(TESTING|TEST|DUMMY|COBA|SIMULASI)\b/i.test([team.schoolName,team.schoolBaseName,team.platoonName].join(' '))) throw Error('Invalid team');
  var to = String(team.email || '');
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(to)) throw Error('Invalid recipient');
  var message = render(team);
  if (!message.subject || /[\r\n]/.test(message.subject) || !message.text || !message.html) throw Error('Invalid template');
  if (PropertiesService.getScriptProperties().getProperty('LBB_OFFICIAL_MAIL_ENABLED') !== 'true') throw Error('Disabled');
  if (MailApp.getRemainingDailyQuota() < 1) throw Error('Daily quota exceeded');
  if (message.html.indexOf('https://lbb.tontimuallimin.com/#lengkapi-berkas')>=0) {
    var base='https://lbb.tontimuallimin.com/#lengkapi-berkas', url=reminderLink_(team);
    message.html=message.html.split(base+'"').join(url+'"');
    message.text=message.text.split(base).join(url);
  }
  MailApp.sendEmail({name:'LBB Mu’allimin 2027',to:to,subject:message.subject,body:message.text,htmlBody:message.html});
}
