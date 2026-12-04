import {useShellServices} from '@ai-gift-shop/contracts';
import {
  APP_COLORS,
  BoundaryFrame,
  useTheme,
  type AppName,
} from '@ai-gift-shop/ui';
import {useIsFocused} from '@react-navigation/native';
import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {useBoundaries} from '../boundaries';
import {bundleOrigin, sharedModules} from '../federation';

const APPS: {name: AppName; role: string}[] = [
  {
    name: 'gift_shell',
    role: 'Store binary. Links the native modules, provides the shared modules and Shell services, loads gift_host.',
  },
  {
    name: 'gift_host',
    role: 'The shop UI: navigation, catalog and cart. Composes gift_recommendations.',
  },
  {
    name: 'gift_recommendations',
    role: 'The "You might also like" carousel. Reads the catalog and cart through contexts.',
  },
];

export function UnderTheHoodScreen() {
  const theme = useTheme();
  const boundaries = useBoundaries();
  const {dependencies, updates} = useShellServices();
  const [checking, setChecking] = React.useState(false);
  const [updateStatus, setUpdateStatus] = React.useState<string | null>(null);
  // Re-reads the runtime state each time the tab is opened: a remote may have loaded since.
  useIsFocused();
  const shared = sharedModules();
  const sharedNames = new Set(shared.map(module => module.name));

  async function checkForUpdates() {
    setChecking(true);
    setUpdateStatus('Checking the loaded bundles…');
    try {
      const {checked, updated} = await updates.check();
      setUpdateStatus(
        updated > 0
          ? `${updated} update${updated === 1 ? '' : 's'} downloaded. Reload to apply.`
          : checked === 0
            ? 'Nothing to check: no bundle came from Zephyr.'
            : 'Up to date.',
      );
    } catch (error) {
      console.error('[gift_host] the update check failed', error);
      setUpdateStatus('The update check failed. Try again.');
    } finally {
      setChecking(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content} testID="under-the-hood">
      <BoundaryFrame
        app="gift_host"
        show={boundaries.show}
        style={styles.frame}>
        <Card>
          <View style={styles.toggleRow}>
            <View style={styles.flex}>
              <Text style={[styles.cardTitle, {color: theme.text}]}>
                Show app boundaries
              </Text>
              <Text style={[styles.muted, {color: theme.textMuted}]}>
                Outlines what each app renders, in its color.
              </Text>
            </View>
            <Switch
              testID="boundaries-toggle"
              value={boundaries.show}
              onValueChange={boundaries.setShow}
              trackColor={{true: theme.accent}}
            />
          </View>
        </Card>

        <Section
          title="Updates"
          caption="Release builds load gift_host and gift_recommendations from Zephyr, through the Shell's update service. A newer version in their environment downloads here and applies on reload.">
          <Card>
            <View style={styles.buttons}>
              <ActionButton
                title={checking ? 'Checking…' : 'Check for updates'}
                testID="check-for-updates"
                disabled={checking}
                onPress={checkForUpdates}
              />
              <ActionButton
                title="Reload app"
                testID="reload-app"
                disabled={checking}
                onPress={updates.reload}
                primary
              />
            </View>
            {updateStatus !== null && (
              <Text
                testID="update-status"
                style={[styles.muted, {color: theme.textMuted}]}>
                {updateStatus}
              </Text>
            )}
          </Card>
        </Section>

        <Section
          title="Environment values"
          caption="ZE_PUBLIC_* values from gift-host's Zephyr environment, or from the build. They apply the next time the Host loads.">
          <Card>
            <Text style={[styles.rowName, {color: theme.text}]}>
              ZE_PUBLIC_SHOP_BANNER
            </Text>
            <Text
              testID="env-shop-banner"
              style={[styles.muted, {color: theme.textMuted}]}>
              {process.env.ZE_PUBLIC_SHOP_BANNER ?? 'not set'}
            </Text>
          </Card>
        </Section>

        <Section title="Apps">
          {APPS.map(app => (
            <Card key={app.name}>
              <View style={styles.appHeader}>
                <View
                  style={[styles.dot, {backgroundColor: APP_COLORS[app.name]}]}
                />
                <Text style={[styles.cardTitle, {color: theme.text}]}>
                  {app.name}
                </Text>
              </View>
              <Text style={[styles.muted, {color: theme.textMuted}]}>
                {app.role}
              </Text>
              <Text
                selectable
                style={[styles.mono, {color: theme.text}]}
                testID={`${app.name}-origin`}>
                {app.name === 'gift_shell'
                  ? 'Bundled with the binary, or served by its Metro in development'
                  : (bundleOrigin(app.name) ?? 'Not loaded yet')}
              </Text>
            </Card>
          ))}
        </Section>

        <Section
          title="Shared modules"
          caption="One copy each, provided by gift_shell. The Host and remote reference them (import: false) instead of bundling their own.">
          <Card>
            {shared.map(module => (
              <View key={`${module.name}@${module.version}`} style={styles.row}>
                <Text style={[styles.rowName, {color: theme.text}]}>
                  {module.name}
                </Text>
                <Text style={[styles.rowValue, {color: theme.textMuted}]}>
                  {module.version} · {module.from}
                  {module.loaded ? '' : ' · not loaded'}
                </Text>
              </View>
            ))}
          </Card>
        </Section>

        <Section
          title="Native packages in the binary"
          caption="Shared ones are imported directly. The rest stay inside the Shell, behind the Shell services in @ai-gift-shop/contracts.">
          <Card>
            {dependencies.map(dependency => (
              <View key={dependency.name} style={styles.row}>
                <Text style={[styles.rowName, {color: theme.text}]}>
                  {dependency.name}
                </Text>
                <Text
                  style={[
                    styles.badge,
                    sharedNames.has(dependency.name)
                      ? {backgroundColor: APP_COLORS.gift_shell, color: 'white'}
                      : {
                          backgroundColor: theme.surfaceMuted,
                          color: theme.text,
                        },
                  ]}>
                  {sharedNames.has(dependency.name)
                    ? 'shared'
                    : 'Shell service'}
                </Text>
              </View>
            ))}
          </Card>
        </Section>
      </BoundaryFrame>
    </ScrollView>
  );
}

function Section({
  title,
  caption,
  children,
}: {
  title: string;
  caption?: string;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, {color: theme.text}]}>{title}</Text>
      {caption !== undefined && (
        <Text style={[styles.muted, styles.caption, {color: theme.textMuted}]}>
          {caption}
        </Text>
      )}
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function Card({children}: {children: React.ReactNode}) {
  const theme = useTheme();
  return (
    <View style={[styles.card, {backgroundColor: theme.surface}]}>
      {children}
    </View>
  );
}

function ActionButton({
  title,
  testID,
  disabled,
  onPress,
  primary = false,
}: {
  title: string;
  testID: string;
  disabled: boolean;
  onPress: () => void;
  primary?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => [
        styles.button,
        {backgroundColor: primary ? theme.accent : theme.surfaceMuted},
        (pressed || disabled) && styles.dimmed,
      ]}>
      <Text
        style={[
          styles.buttonText,
          {color: primary ? theme.onAccent : theme.text},
        ]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {paddingBottom: 24},
  frame: {margin: 4, marginTop: 14, padding: 12},
  flex: {flex: 1},
  buttons: {flexDirection: 'row', gap: 10},
  button: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: 999,
  },
  buttonText: {fontSize: 14, fontWeight: '700'},
  dimmed: {opacity: 0.6},
  card: {borderRadius: 18, padding: 14, gap: 6},
  cardTitle: {fontSize: 16, fontWeight: '700'},
  muted: {fontSize: 13, lineHeight: 18},
  toggleRow: {flexDirection: 'row', alignItems: 'center', gap: 12},
  section: {marginTop: 22},
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  caption: {marginTop: 4},
  sectionBody: {marginTop: 10, gap: 10},
  appHeader: {flexDirection: 'row', alignItems: 'center', gap: 8},
  dot: {width: 10, height: 10, borderRadius: 5},
  mono: {
    fontSize: 12,
    fontFamily: Platform.select({ios: 'Menlo', default: 'monospace'}),
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 12,
  },
  rowName: {fontSize: 14, fontWeight: '600', flexShrink: 1},
  rowValue: {fontSize: 12},
  badge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
