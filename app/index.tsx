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
