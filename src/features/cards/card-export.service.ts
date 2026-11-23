import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { createCardsPrintHtml, type CardRecord } from './card.service';

export async function printCards(cards: CardRecord[]) {
  const html = await createCardsPrintHtml(cards);
  await Print.printAsync({ html });
}

export async function shareCardsAsPdf(cards: CardRecord[]) {
  const html = await createCardsPrintHtml(cards);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  const file = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(file.uri, {
    dialogTitle: cards.length === 1 ? 'Download participant card PDF' : 'Download participant cards PDF',
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
  });
}
