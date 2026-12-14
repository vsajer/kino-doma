# Kino doma

Aplikace pro Home Assistant OS (amd64) s testem přehrávání na televizoru přes Media Station X. Web nabízí hledání v uloženém seznamu titulů. Filmy a seriály nejsou součástí balíčku. Přehrát lze testovací klip H.264/AAC.

## Instalace

1. V Home Assistantu otevři Nastavení → Aplikace → Instalovat aplikaci → ⋮ → Repozitáře.
2. Přidej https://github.com/vsajer/kino-doma a zkontroluj aktualizace.
3. Nainstaluj Kino doma a spusť aplikaci. Otevři webové rozhraní.
4. V Media Station X v Settings → Start Parameter → Setup zadej místní IP adresu Home Assistantu s portem 18746 a vyber test videa.

Port 18746 používá HTTP bez přihlášení. Ponech ho pouze v důvěryhodné domácí síti. Aplikace nevyžaduje změny ochranného režimu ani přístup ke konfiguraci Home Assistantu.
