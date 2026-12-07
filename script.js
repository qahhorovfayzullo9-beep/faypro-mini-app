
const tg = window.Telegram?.WebApp;

if (tg) {
    tg.ready();
    tg.expand();
}

// HTML elementlari
const fromCurrency = document.getElementById("fromCurrency");
const toCurrency = document.getElementById("toCurrency");
const amountInput = document.getElementById("amount");
const resultElement = document.getElementById("result");
const rateInfo = document.getElementById("rateInfo");
const swapButton = document.getElementById("swapButton");

// Valyutalar
const currencies = [
    "UZS", "USD", "EUR", "RUB", "GBP", "CNY",
    "JPY", "CHF", "CAD", "AUD", "NZD", "SEK",
    "NOK", "DKK", "PLN", "CZK", "HUF", "TRY",
    "INR", "KRW", "SGD", "HKD", "ZAR", "BRL",
    "MXN", "THB", "IDR", "MYR", "PHP", "ILS"
];

// Valyutalarni ro'yxatga joylash
function loadCurrencies() {
    currencies.forEach(currency => {
        const option1 = document.createElement("option");
        option1.value = currency;
        option1.textContent = currency;

        const option2 = option1.cloneNode(true);

        fromCurrency.appendChild(option1);
        toCurrency.appendChild(option2);
    });

    fromCurrency.value = "USD";
    toCurrency.value = "UZS";
}

// CBU kurslarini olish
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

// Hisoblash
let requestNumber = 0;

async function convertCurrency() {
    const currentRequest = ++requestNumber;

    const from = fromCurrency.value;
    const to = toCurrency.value;
    const amount = Number(amountInput.value);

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

        // UZS bilan hisoblash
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
            // Xorijiy valyutalarni o'zaro aylantirish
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

// Sonlarni chiroyli ko'rsatish
function formatNumber(number) {
    return new Intl.NumberFormat("en-US", {
        maximumFractionDigits: 4
    }).format(number);
}

// Kalkulyator tugmalari
document.querySelectorAll(".calculator button").forEach(button => {
    button.addEventListener("click", () => {
        const number = button.dataset.number;
        const action = button.dataset.action;

        if (number !== undefined) {
            if (number === "." && amountInput.value.includes(".")) {
                return;
            }

            if (amountInput.value === "0" && number !== ".") {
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

    fromCurrency.value = toCurrency.value;
    toCurrency.value = oldFrom;

    convertCurrency();
});

// O'zgarishlarni kuzatish
fromCurrency.addEventListener("change", convertCurrency);
toCurrency.addEventListener("change", convertCurrency);
amountInput.addEventListener("input", convertCurrency);

// Ishga tushirish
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
