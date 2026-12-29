/**
 * Well-known throwaway mailbox providers. Subdomains count too. While signup
 * credits are on, these addresses can't register (see `core/auth`). Services
 * people keep long term (Apple Hide My Email, SimpleLogin, addy.io, Firefox
 * Relay) are left out on purpose.
 */
const DOMAINS = `
0-mail.com 10minutemail.com 10minutemail.net 10minutemail.org 10minutemail.co.uk
10minmail.com 10minmail.de 1secmail.com 1secmail.net 1secmail.org 20minutemail.com
20minutemail.it armyspy.com bccto.me burnermail.io chacuo.net
cuvox.de dayrep.com deadaddress.com discard.email discardmail.com
discardmail.de dispostable.com dropmail.me einrot.com emailfake.com
emailondeck.com emailtemporanea.net emltmp.com fakeinbox.com fakemail.net
fakemailgenerator.com fleckens.hu generator.email getairmail.com getnada.com
grr.la guerrillamail.biz guerrillamail.com guerrillamail.de guerrillamail.info
guerrillamail.net guerrillamail.org guerrillamailblock.com gustr.com harakirimail.com
inboxbear.com inboxkitten.com incognitomail.com incognitomail.org jetable.org
jourrapide.com linshiyouxiang.net mail-temp.com mail.tm mail7.io mailcatch.com
maildrop.cc mailexpire.com mailforspam.com mailinator.com mailinator.net
mailinator2.com mailnesia.com mailnull.com mailpoof.com mailsac.com mailtemp.info
meltmail.com minutemail.com mintemail.com mohmal.com moakt.com moakt.cc mytemp.email
mytrashmail.com nada.email nowmymail.com one-time.email pokemail.net
rhyta.com sharklasers.com spam4.me spambog.com spambox.us spamex.com spamgourmet.com
superrito.com teleworm.us temp-mail.io temp-mail.org temp-mail.ru tempail.com
tempemail.co tempemail.com tempemail.net tempinbox.com tempmail.com tempmail.de
tempmail.dev tempmail.net tempmail.plus tempmailaddress.com tempmailo.com tempmailer.com
tempr.email temporarymail.com throwawaymail.com throwawayemailaddress.com tmail.ws
tmailor.com tmpmail.net tmpmail.org trash-mail.com trash-mail.de trashmail.com
trashmail.de trashmail.io trashmail.me trashmail.net trashmail.ws wegwerfemail.de
wegwerfmail.de wegwerfmail.net wegwerfmail.org yopmail.com yopmail.fr yopmail.net
`;

const BLOCKED = new Set(DOMAINS.trim().split(/\s+/));

export function isDisposableEmail(email: string): boolean {
  const labels = email
    .slice(email.lastIndexOf('@') + 1)
    .trim()
    .toLowerCase()
    .replace(/\.$/, '')
    .split('.');
  return labels.some((_, index) => BLOCKED.has(labels.slice(index).join('.')));
}
