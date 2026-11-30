import * as yup from 'yup';

// The server posts to this address, so only the browsers' real push services are accepted.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];

function isPushService(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.port && PUSH_HOSTS.some((host) => host.test(url.hostname));
  } catch {
    return false;
  }
}

const endpoint = yup
  .string()
  .required('Missing notification address')
  .max(2000)
  .test('push-service', 'This browser’s notification service isn’t supported', (v) => !v || isPushService(v));

const key = yup.string().required('Missing notification key').max(255).matches(/^[A-Za-z0-9_\-+/=]+$/, 'Invalid notification key');

export const subscriptionBody = yup.object({
  endpoint,
  keys: yup.object({ p256dh: key, auth: key }).required(),
});

export const endpointBody = yup.object({ endpoint });
