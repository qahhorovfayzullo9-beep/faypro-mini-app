
const tg = window.Telegram?.WebApp;

if (tg) {
    tg.ready();
    tg.expand();
}

// HTML elementlari
const fromCurrency = document.getElementById("fromCurrency");
const toCurrency = document.getElementById("toCurrency");

const fromSearch = document.getElementById("fromSearch");
const toSearch = document.getElementById("toSearch");

const amountInput = document.getElementById("amount");
const resultElement = document.getElementById("result");
const rateInfo = document.getElementById("rateInfo");
const swapButton = document.getElementById("swapButton");

// Valyutalar ro'yxati
const currencies = [
    "UZS", "USD", "EUR", "RUB", "GBP", "CNY",
    "JPY", "CHF", "CAD", "AUD", "NZD", "SEK",
    "NOK", "DKK", "PLN", "CZK", "HUF", "TRY",
    "INR", "KRW", "SGD", "HKD", "ZAR", "BRL",
    "MXN", "THB", "IDR", "MYR", "PHP", "ILS"
];

// Valyuta ro'yxatini yaratish
function renderCurrencies(selectElement, searchText, preferredValue) {
    const search = searchText.trim().toUpperCase();

    const filtered = currencies.filter(currency =>
        currency.includes(search)
    );

    selectElement.innerHTML = "";

    if (filtered.length === 0) {
        const option = document.createElement("option");
        option.textContent = "Topilmadi";
        option.disabled = true;
        option.selected = true;
        selectElement.appendChild(option);
        return;
    }

    filtered.forEach(currency => {
        const option = document.createElement("option");
        option.value = currency;
        option.textContent = currency;
        selectElement.appendChild(option);
    });

    if (filtered.includes(preferredValue)) {
        selectElement.value = preferredValue;
    } else {
        selectElement.value = filtered[0];
    }
}

// Dastlabki valyutalarni yuklash
function loadCurrencies() {
    renderCurrencies(fromCurrency, "", "USD");
    renderCurrencies(toCurrency, "", "UZS");
}

// CBU kurslari
let cbuRates = {};

async function loadCBURates() {
    const response = await fetch(
        "https://cbu.uz/uz/arkhiv-kursov-valyut/json/"
    );

    if (!response.ok) {
        throw new Error("CBU serveridan javob olinmadi");
    }

    const data = await response.json();

    cbuRates = {};

    data.forEach(item => {
        cbuRates[item.Ccy] =
            Number(item.Rate) / Number(item.Nominal);
    });
}

// Sonlarni formatlash
function formatNumber(number) {
    return new Intl.NumberFormat("en-US", {
        maximumFractionDigits: 4
    }).format(number);
}

// Hisoblash
let requestNumber = 0;

async function convertCurrency() {
    const currentRequest = ++requestNumber;

    const from = fromCurrency.value;
    const to = toCurrency.value;
    const amount = Number(amountInput.value);

    if (!from || !to) return;

    if (!Number.isFinite(amount) || amount < 0) {
        resultElement.textContent = "0";
        rateInfo.textContent = "Miqdorni tekshiring";
        return;
    }

    if (from === to) {
        resultElement.textContent = formatNumber(amount);
        rateInfo.textContent = `1 ${from} = 1 ${to}`;
        return;
    }

    try {
        let rate;

        // UZS bilan konvertatsiya
        if (from === "UZS" || to === "UZS") {
            const currency = from === "UZS" ? to : from;
            const uzsRate = cbuRates[currency];

            if (!uzsRate) {
                throw new Error(
                    `${currency} uchun CBU kursi topilmadi`
                );
            }

            rate = from === "UZS"
                ? 1 / uzsRate
                : uzsRate;

        } else {
            // Xorijiy valyutalar o'rtasida
            const url =
                `https://api.frankfurter.dev/v1/latest` +
                `?base=${from}&symbols=${to}`;

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(
                    "Bu valyutalar uchun kurs topilmadi"
                );
            }

            const data = await response.json();
            rate = data.rates[to];
        }

        if (currentRequest !== requestNumber) return;

        if (!Number.isFinite(rate)) {
            throw new Error("Kurs ma'lumoti topilmadi");
        }

        const result = amount * rate;

        resultElement.textContent = formatNumber(result);

        rateInfo.textContent =
            `1 ${from} = ${formatNumber(rate)} ${to}`;

    } catch (error) {
        if (currentRequest !== requestNumber) return;

        resultElement.textContent = "—";
        rateInfo.textContent =
            "Kursni olishda xatolik: " + error.message;
    }
}

// Birinchi valyutani qidirish
fromSearch.addEventListener("input", () => {
    const current = fromCurrency.value;

    renderCurrencies(
        fromCurrency,
        fromSearch.value,
        current
    );

    convertCurrency();
});

// Ikkinchi valyutani qidirish
toSearch.addEventListener("input", () => {
    const current = toCurrency.value;

    renderCurrencies(
        toCurrency,
        toSearch.value,
        current
    );

    convertCurrency();
});

// Kalkulyator tugmalari
document.querySelectorAll(".calculator button").forEach(button => {
    button.addEventListener("click", () => {
        const number = button.dataset.number;
        const action = button.dataset.action;

        if (number !== undefined) {
            if (
                number === "." &&
                amountInput.value.includes(".")
            ) {
                return;
            }

            if (
                amountInput.value === "0" &&
                number !== "."
            ) {
                amountInput.value = number;
            } else {
                amountInput.value += number;
            }
        }

        if (action === "clear") {
            amountInput.value = "0";
        }

        if (action === "delete") {
            amountInput.value =
                amountInput.value.slice(0, -1) || "0";
        }

        convertCurrency();
    });
});

// Valyutalarni almashtirish
swapButton.addEventListener("click", () => {
    const oldFrom = fromCurrency.value;
    const oldTo = toCurrency.value;

    fromSearch.value = "";
    toSearch.value = "";

    renderCurrencies(fromCurrency, "", oldTo);
    renderCurrencies(toCurrency, "", oldFrom);

    convertCurrency();
});

// Tanlov o'zgarganda hisoblash
fromCurrency.addEventListener("change", convertCurrency);
toCurrency.addEventListener("change", convertCurrency);
amountInput.addEventListener("input", convertCurrency);

// Dasturni ishga tushirish
async function startApp() {
    loadCurrencies();

    try {
        await loadCBURates();
        await convertCurrency();

        rateInfo.textContent += " • CBU kurslari";
    } catch (error) {
        rateInfo.textContent =
            "Kurslarni yuklab bo'lmadi. Internetni tekshiring.";

        console.error(error);
    }
}

startApp();
