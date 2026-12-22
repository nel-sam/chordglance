import { faCheck } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { Text, View } from '../components/Themed';
import Colors from '../constants/Colors';
import useColorScheme from '../hooks/useColorScheme';
import { FREE_CUSTOM_SONG_LIMIT } from '../services/premium';
import { usePremium } from '../state/PremiumProvider';

const benefits = ['pro-benefit-songs', 'pro-benefit-setlists', 'pro-benefit-sections'];

/** Pro overview. Purchasing is not available yet: a payment provider arrives in a later milestone. */
export default function UpgradeScreen() {
  const { t } = useTranslation();
  const colors = Colors[useColorScheme()];
  const { isPro } = usePremium();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>{t('pro-title')}</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>{t('pro-subtitle', { limit: FREE_CUSTOM_SONG_LIMIT })}</Text>

      <View style={styles.benefits}>
        {benefits.map((key) => (
          <View key={key} style={styles.benefit}>
            <FontAwesomeIcon icon={faCheck} color={colors.accentText} />
            <Text style={[styles.benefitText, { color: colors.text }]}>{t(key)}</Text>
          </View>
        ))}
      </View>

      <View style={[styles.notice, { backgroundColor: colors.surface, borderLeftColor: colors.accent }]}>
        <Text style={[styles.noticeText, { color: colors.text }]}>
          {isPro ? t('pro-active') : t('pro-coming-soon')}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 680,
    padding: 24,
    gap: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 21,
  },
  benefits: {
    gap: 14,
  },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  benefitText: {
    flex: 1,
    fontSize: 16,
  },
  notice: {
    padding: 14,
    borderLeftWidth: 3,
    borderRadius: 5,
  },
  noticeText: {
    fontSize: 14,
    lineHeight: 20,
  },
});
