import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useColors, spacing, radius, fonts } from '@/constants/theme';

export default function PrivacyScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = createStyles(colors);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Tillbaka</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Integritetspolicy</Text>
        <View style={{ width: 80 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={styles.updated}>Senast uppdaterad: maj 2026</Text>

        <Text style={styles.sectionTitle}>1. Vilken data samlar vi in?</Text>
        <Text style={styles.body}>
          När du använder Myndra samlar vi in följande information:{'\n\n'}
          • Kontoinformation: namn, e-postadress{'\n'}
          • Profildata: intressen, styrkor, arbetsstil{'\n'}
          • Projektdata: titlar, beskrivningar, uppgifter, deadlines{'\n'}
          • Chattmeddelanden: meddelanden du skickar i gruppchatten och AI-chatten{'\n'}
          • Filer: dokument du laddar upp till projekt
        </Text>

        <Text style={styles.sectionTitle}>2. Varför samlar vi in data?</Text>
        <Text style={styles.body}>
          Vi samlar in data för att:{'\n\n'}
          • Appen ska fungera (visa dina projekt, skicka meddelanden){'\n'}
          • AI:n ska kunna generera relevanta uppgifter baserat på din profil{'\n'}
          • Skicka notiser om deadlines och nya meddelanden
        </Text>

        <Text style={styles.sectionTitle}>3. Hur lagras din data?</Text>
        <Text style={styles.body}>
          Din data lagras säkert i Google Firebase (Google Cloud Platform). Servrar finns i EU och USA. All kommunikation sker via krypterade anslutningar (HTTPS/TLS).
        </Text>

        <Text style={styles.sectionTitle}>4. AI och din data</Text>
        <Text style={styles.body}>
          Myndra använder Google Gemini för att generera uppgifter och ge råd. När du använder AI-funktioner skickas relevant projektinformation (beskrivningar, medlemsprofiler) till Googles AI-tjänst för att generera svar. Google kan använda denna data enligt sina egna villkor.
        </Text>

        <Text style={styles.sectionTitle}>5. Delning med tredje part</Text>
        <Text style={styles.body}>
          Vi säljer aldrig din data. Din data delas bara med:{'\n\n'}
          • Google Firebase (lagring och autentisering){'\n'}
          • Google Gemini (AI-funktioner){'\n'}
          • Expo (push-notiser){'\n\n'}
          Dessa tjänster har egna integritetspolicyer.
        </Text>

        <Text style={styles.sectionTitle}>6. Dina rättigheter</Text>
        <Text style={styles.body}>
          Du har rätt att:{'\n\n'}
          • Se vilken data vi har om dig{'\n'}
          • Rätta felaktig information (via din profil){'\n'}
          • Ta bort ditt konto och all tillhörande data{'\n'}
          • Exportera din data{'\n\n'}
          Du kan ta bort ditt konto under Inställningar → Ta bort konto.
        </Text>

        <Text style={styles.sectionTitle}>7. Cookies och spårning</Text>
        <Text style={styles.body}>
          Myndra använder inga tredjepartscookies eller spårning i reklamsyfte. Vi använder lokal lagring för att spara dina inställningar (t.ex. tema).
        </Text>

        <Text style={styles.sectionTitle}>8. Barn och unga</Text>
        <Text style={styles.body}>
          Myndra är avsedd för användare som är 13 år eller äldre. Vi samlar inte medvetet in data från barn under 13 år.
        </Text>

        <Text style={styles.sectionTitle}>9. Ändringar</Text>
        <Text style={styles.body}>
          Vi kan uppdatera denna policy. Vid väsentliga ändringar meddelar vi dig via appen.
        </Text>

        <Text style={styles.sectionTitle}>10. Kontakt</Text>
        <Text style={styles.body}>
          Har du frågor om hur vi hanterar din data? Kontakta oss via appen.
        </Text>
      </ScrollView>
    </View>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backButton: { width: 80 },
    backButtonText: { fontSize: 16, fontFamily: fonts.regular, color: colors.primary },
    headerTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.textPrimary },
    scroll: { flex: 1 },
    content: { padding: spacing.lg, paddingBottom: 48 },
    updated: { fontSize: 12, fontFamily: fonts.regular, color: colors.textSecondary, marginBottom: spacing.lg },
    sectionTitle: { fontSize: 16, fontFamily: fonts.bold, color: colors.textPrimary, marginTop: spacing.lg, marginBottom: spacing.sm },
    body: { fontSize: 14, fontFamily: fonts.regular, color: colors.textPrimary, lineHeight: 22 },
  });
}
