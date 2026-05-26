import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useColors, spacing, radius, fonts } from '@/constants/theme';

export default function TermsScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = createStyles(colors);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Tillbaka</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Användarvillkor</Text>
        <View style={{ width: 80 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={styles.updated}>Senast uppdaterad: maj 2026</Text>

        <Text style={styles.sectionTitle}>1. Om Myndra</Text>
        <Text style={styles.body}>
          Myndra är en app för att organisera grupparbeten i skolan. Appen hjälper dig att skapa projekt, fördela uppgifter med hjälp av AI, och kommunicera med ditt team.
        </Text>

        <Text style={styles.sectionTitle}>2. Vem kan använda Myndra</Text>
        <Text style={styles.body}>
          Du måste vara minst 13 år för att använda Myndra. Genom att skapa ett konto bekräftar du att du uppfyller detta ålderskrav.
        </Text>

        <Text style={styles.sectionTitle}>3. Ditt konto</Text>
        <Text style={styles.body}>
          Du ansvarar för att hålla dina inloggningsuppgifter säkra. Dela inte ditt lösenord med andra. Om du misstänker att någon fått tillgång till ditt konto, byt lösenord omedelbart.
        </Text>

        <Text style={styles.sectionTitle}>4. Användning av tjänsten</Text>
        <Text style={styles.body}>
          Du får använda Myndra för skolarbete och grupprojekt. Du får inte:{'\n\n'}
          • Använda appen för att trakassera, mobba eller hota andra{'\n'}
          • Ladda upp olagligt eller stötande innehåll{'\n'}
          • Försöka manipulera eller störa tjänsten{'\n'}
          • Skapa falska konton eller utge dig för att vara någon annan
        </Text>

        <Text style={styles.sectionTitle}>5. Innehåll</Text>
        <Text style={styles.body}>
          Allt innehåll du skapar i Myndra (projektbeskrivningar, meddelanden, filer) tillhör dig. Vi gör inte anspråk på äganderätt till ditt innehåll. Dock ger du oss rätt att lagra och visa ditt innehåll för att tjänsten ska fungera.
        </Text>

        <Text style={styles.sectionTitle}>6. AI-genererat innehåll</Text>
        <Text style={styles.body}>
          Myndra använder AI (Google Gemini) för att generera uppgiftsförslag och ge råd. AI-genererat innehåll är förslag och ska inte betraktas som fakta. Kontrollera alltid viktig information själv.
        </Text>

        <Text style={styles.sectionTitle}>7. Avstängning</Text>
        <Text style={styles.body}>
          Vi förbehåller oss rätten att stänga av eller ta bort konton som bryter mot dessa villkor, utan förvarning.
        </Text>

        <Text style={styles.sectionTitle}>8. Ändringar</Text>
        <Text style={styles.body}>
          Vi kan uppdatera dessa villkor. Vid större ändringar meddelar vi dig via appen. Fortsatt användning efter ändringar innebär att du accepterar de nya villkoren.
        </Text>

        <Text style={styles.sectionTitle}>9. Kontakt</Text>
        <Text style={styles.body}>
          Har du frågor om dessa villkor? Kontakta oss via appen eller e-post.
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
