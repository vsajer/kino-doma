# Kino doma

Aplikace pro Home Assistant OS (amd64). V zabezpečeném webovém rozhraní nabízí filmové novinky ze Stream Cinema, volbu verze na KRA.sk a přehrávání přes SC Helper bez spuštěného Kodi. Dostupnost závisí na službách, oprávněních účtu a podpoře formátu v přehrávači.

## Instalace

1. V Home Assistantu otevři Nastavení → Aplikace → Obchod s aplikacemi → ⋮ → Repozitáře.
2. Přidej https://github.com/vsajer/kino-doma a zkontroluj aktualizace.
3. Nainstaluj Kino doma. V nastavení aplikace pro přehrávání zapni sc_helper, ulož změny a restartuj aplikaci. Sdílení share_kra_lan může zůstat vypnuté.
4. V Home Assistantu přes důvěryhodné HTTPS otevři aplikaci a stiskni Otevřít webové rozhraní. Při varování o certifikátu nepokračuj.

## Novinky → film → verze

1. Přihlas se ke KRA.sk. Vyber Novinky nebo Novinky dabované. Přečti si informace o použití registrace, potvrď souhlas a stiskni Načíst novinky.
2. Do vyhledávání zadej celý název nebo jeho část, případně rok. Hledá se v načtených položkách, fungují české, slovenské i původní názvy bez ohledu na diakritiku. Pokud služba nabízí pokračování seznamu, použij Načíst další filmy.
3. Vyber film. U dostupných verzí uvidíš údaje o kvalitě, jazyku, formátu, velikosti a zvuku podle toho, co dodá katalog. Vyber konkrétní verzi. V případě blokovaného automatického spuštění použij tlačítko ▶ přímo v přehrávači. Zpět na novinky zachová rozepsané hledání.

Chyba uvádí fázi, ve které nastala. Při HTTP 503 zkus načtení později. Chyba Novinek přichází před spuštěním videa. Pomůže rozlišit ji od chyb při výběru verze, v Helperu nebo při dekódování. Server předává původní formát bez převodu. Pokud prohlížeč film nedekóduje, zkus jinou dostupnou verzi.

## Soukromí a relace

Heslo posílá prohlížeč přímo službě KRA.sk. N100 dostává relaci pro jednotlivé dotazy. Katalog vyžaduje existující registraci Stream Cinema v souboru sc.json na přihlášeném účtu. Aplikace ji pouze čte. Při přehrání dostane relaci KRA.sk také místní SC Helper. Do nastavení aplikace nepatří uživatelské jméno, heslo ani přístupové údaje.

Po 45 minutách nečinnosti v seznamu obnov Novinky. Přístup k vybranému videu je v aplikaci vázaný na přihlášeného uživatele a trvá nejvýše čtyři hodiny, případně kratší dobu podle platnosti zdroje. Spuštění další verze nahradí předchozí přístup k videu. Ukončením místní relace zrušíš výběr v této aplikaci.

SC Helper 1.22.1 je ve výchozím stavu vypnutý. Při zapnutém startu se stáhnou soubory třetí strany z cder.sk. Aplikace ověří tři kontrolní součty SHA-256 a spustí službu pod samostatným uživatelem uvnitř kontejneru. Služba má přístup k síti. Stav připravenosti na portu 18746 ověřuje místní odpověď Helperu.

## Domácí síť a Media Station X

Port 18746 používá HTTP bez přihlášení. Ponech ho pouze v důvěryhodné domácí síti. Slouží pro testovací videa a ukázkový seznam názvů. Výběr filmových verzí je dostupný jen v přihlášeném rozhraní aplikace.

V Media Station X zadej v Settings → Start Parameter → Setup místní adresu Home Assistantu s portem 18746. Testy MP4 a HLS přehrávají stejný 12sekundový klip. Volitelné síťové sdílení zpřístupní přímý odkaz na vlastní video všem s přístupem k portu 18746. Do kra_url zadávej jen dočasnou adresu HTTPS z poddomény kra.sk, kterou smíš sdílet. Adresa může zůstat v zálohách. Po testu sdílení vypni, smaž adresu a restartuj aplikaci.
