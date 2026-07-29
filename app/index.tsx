import Head from 'expo-router/head';
import { View } from 'react-native';

import FireflyLab from '../components/firefly-lab';

export default function Index() {
  return (
    <>
      <Head>
        <title>Firefly Synchronisation</title>
        <meta
          name="description"
          content="Pulse-coupled oscillators after Mirollo and Strogatz, 1990. Fireflies learn to agree."
        />
        {/* Explicit icon link: the dev server serves no favicon markup at all,
            and the fresh URL sidesteps the browser's per-origin favicon cache. */}
        <link rel="icon" type="image/png" sizes="96x96" href="/favicon.png" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content="Fireflies learn to agree" />
        <meta
          property="og:description"
          content="No leader, nobody keeping time. Each one pushes its rhythm forward a little whenever it catches a neighbour flashing. An interactive field of pulse-coupled oscillators, after Mirollo and Strogatz."
        />
        <meta property="og:url" content="https://fireflies.expo.app" />
        <meta property="og:image" content="https://fireflies.expo.app/og.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Fireflies learn to agree" />
        <meta name="twitter:image" content="https://fireflies.expo.app/og.png" />
      </Head>
      <View style={{ flex: 1 }}>
        <FireflyLab
          dom={{
            scrollEnabled: false,
            contentInsetAdjustmentBehavior: 'never',
            style: { flex: 1 },
          }}
        />
      </View>
    </>
  );
}
