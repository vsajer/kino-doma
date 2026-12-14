# Kino doma

Aplikace pro Home Assistant OS (amd64) s testem přehrávání na televizoru přes Media Station X. Web nabízí hledání v uloženém seznamu titulů. Filmy a seriály nejsou součástí balíčku. Přehrát lze testovací klip H.264/AAC.

## Instalace

1. V Home Assistantu otevři Nastavení → Aplikace → Instalovat aplikaci → ⋮ → Repozitáře.
2. Přidej https://github.com/vsajer/kino-doma a zkontroluj aktualizace.
3. Nainstaluj Kino doma a spusť aplikaci. Otevři webové rozhraní.
4. V Media Station X v Settings → Start Parameter → Setup zadej místní IP adresu Home Assistantu s portem 18746 a vyber test videa.

Port 18746 používá HTTP bez přihlášení. Ponech ho pouze v důvěryhodné domácí síti. Aplikace nevyžaduje změny ochranného režimu ani přístup ke konfiguraci Home Assistantu.

## Přehrávání v televizi

Po aktualizaci znovu spusť Media Station X. Test MP4 a Test HLS přehrávají stejný 12sekundový klip. Pokud zůstala stará nabídka, obnov nastavení počáteční adresy.

Volitelná položka KRA.sk je určena jen pro přímý, dočasný odkaz HTTPS na video z poddomény kra.sk, které smíš sdílet. V nastavení aplikace vyplň kra_url a zapni share_kra_lan. Ulož a restartuj aplikaci. Televize se připojí ke zdroji přímo. Stránka souboru, katalogové číslo ani jméno filmu nestačí. Nepoužívej heslo ani přihlašovací token.

Každý s přístupem k portu 18746 může po zapnutí získat odkaz. Ten zůstává v nastavení aplikace a může být v zálohách. Používej jen v důvěryhodné domácí síti. Po testu sdílení vypni, smaž adresu a restartuj aplikaci. Nesdílej konfiguraci ani výpis odkazu. Pokud odkaz vyprší nebo je vázaný na jiného klienta, přehrávání nemusí fungovat.

## Přihlášení ke KRA.sk od verze 1.4.0

V Home Assistantu otevři přes důvěryhodnou adresu HTTPS aplikaci Kino doma a zvol Otevřít webové rozhraní. Při varování o certifikátu nepokračuj. Prohlížeč posílá heslo přímo KRA.sk. Klient v aplikaci používá relaci pro jednotlivé dotazy na předplatné, soubory a odkazy. Relaci neukládá na disk. Obnovení stránky ukončí místní relaci. Přihlášení nezapíná sdílení do TV. Názvy z katalogu samy neurčují soubor KRA.sk.

## SC Helper 1.22.1

V nastavení aplikace zapni sc_helper, ulož změny a restartuj aplikaci. Na portu 18746 zkontroluj stav po minutě. Při každém zapnutém startu se z cder.sk stahuje kód třetí strany. Aplikace ověří tři pevné kontrolní součty SHA-256 a spustí službu pod samostatným uživatelem uvnitř kontejneru. Služba má přístup k síti. Výchozí stav je vypnuto.

Stav běží potvrzuje odpověď místní služby. Tato verze nepředává Helperu relaci KRA.sk a neřeší autorizaci katalogu Stream Cinema ani automatické přehrání titulů.

## Experimentální test Stream Cinema 1.6.0

Ve webovém rozhraní přes HTTPS po přihlášení ke KRA.sk najdeš test Facing El Chapo 4K CZ. Vyžaduje funkční SC Helper. Spuštění vyžaduje výslovný souhlas s předáním relace účtu službě Stream Cinema a místnímu Helperu. Relace umožňuje přístup k účtu. Při zjištění sc.json nebo při chybě kontroly souborů se nová registrace neprovede. Aplikace nepřepisuje zálohy. Nový token zůstává pouze v paměti až hodinu. Případná registrace u služby může přetrvat. Přijetí registrace, schválení klienta a přehrávání skutečného filmu zatím nebylo ověřeno. Přehrávač nepřevádí formáty.
