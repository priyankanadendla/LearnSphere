'use strict';
const CHANNELS=['email','inApp','sms'];
function filterNotificationChannels(preferences, notificationType, requestedChannels=CHANNELS) {
  if (!preferences || typeof preferences!=='object' || typeof notificationType!=='string' || !Array.isArray(requestedChannels)) throw new TypeError('Valid preferences, notificationType, and channels are required');
  return requestedChannels.filter(channel=>{
    if(!CHANNELS.includes(channel)) throw new TypeError('Unsupported notification channel: '+channel);
    const setting=preferences[channel];
    return setting===true || (setting && typeof setting==='object' && setting[notificationType]===true);
  });
}
module.exports={filterNotificationChannels,NOTIFICATION_CHANNELS:CHANNELS};
