import { faMinus, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { Pressable, StyleSheet, View } from 'react-native';

import { Fonts } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { Text } from '../Themed';

/** − value + for play counts. */
export function Stepper({
  value,
  onDecrease,
  onIncrease,
  decreaseLabel,
  increaseLabel,
  canDecrease = true,
  canIncrease = true,
  color,
}: {
  value: string;
  onDecrease: () => void;
  onIncrease: () => void;
  decreaseLabel: string;
  increaseLabel: string;
  canDecrease?: boolean;
  canIncrease?: boolean;
  color?: string;
}) {
  const { colors } = useTheme();
  const tint = color ?? colors.text;
  return (
    <View style={styles.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={decreaseLabel}
        accessibilityState={{ disabled: !canDecrease }}
        disabled={!canDecrease}
        onPress={onDecrease}
        style={[styles.button, { opacity: canDecrease ? 1 : 0.35 }]}>
        <FontAwesomeIcon icon={faMinus} size={18} color={tint} />
      </Pressable>
      <Text style={[styles.value, { color: tint }]}>{value}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={increaseLabel}
        accessibilityState={{ disabled: !canIncrease }}
        disabled={!canIncrease}
        onPress={onIncrease}
        style={[styles.button, { opacity: canIncrease ? 1 : 0.35 }]}>
        <FontAwesomeIcon icon={faPlus} size={18} color={tint} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    minWidth: 36,
    textAlign: 'center',
    fontFamily: Fonts.bold,
    fontSize: 18,
  },
});
