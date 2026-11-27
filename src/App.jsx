
import { useState, useRef, useEffect } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { auth, db } from './firebase'
import Auth from './Auth'
import './App.css'

// --------------------------------------------------
// 1. EXTRACT AMOUNT: ENGLISH, MARATHI AND HINDI
// --------------------------------------------------


function extractAmount(sentence) {
  const numericMatch = sentence.match(
    /(?:₹|rs\.?|inr)?\s*([\d,]+)\s*(?:rupees?|रुपये|रुपया|रुपए)?/i
  )

  if (numericMatch) {
    const amount = Number(numericMatch[1].replace(/,/g, ''))
    if (Number.isFinite(amount) && amount > 0) return amount
  }

  const words = {
    'हजार रुपये': 1000,
    'हजार रुपया': 1000,
    'हज़ार': 1000,
    'हजार': 1000,
    'पंचवीस हजार': 25000,
    'पंधरा हजार': 15000,
    'दहा हजार': 10000,
    'दस हजार': 10000,
    'पाच हजार': 5000,
    'पाँच हजार': 5000,
    'पांच हजार': 5000,
    'चार हजार': 4000,
    'तीन हजार': 3000,
    'दोन हजार': 2000,
    'दो हजार': 2000,
    'एक हजार': 1000,
    'पाचशे': 500,
    'पाँच सौ रुपये': 500,
    'पांच सौ रुपये': 500,
    'पाँच सौ': 500,
    'पांच सौ': 500,
    'नऊशे': 900,
    'नौ सौ': 900,
    'आठशे': 800,
    'आठ सौ': 800,
    'सातशे': 700,
    'सात सौ': 700,
    'सहाशे': 600,
    'छह सौ': 600,
    'छः सौ': 600,
    'चारशे': 400,
    'चार सौ': 400,
    'तीनशे': 300,
    'तीन सौ': 300,
    'दोनशे': 200,
    'दो सौ': 200,
    'दीडशे': 150,
    'शंभर': 100,
    'एक सौ': 100,
    'सौ': 100,
    'पन्नास': 50,
    'पचास': 50,
    'चाळीस': 40,
    'चालीस': 40,
    'तीस': 30,
    'वीस': 20,
    'बीस': 20,
    'पंधरा': 15,
    'पंद्रह': 15,
    'दहा': 10,
    'दस': 10,
    'पाच': 5,
    'पांच': 5,
    'पाँच': 5,
  }

  const sortedWords = Object.keys(words).sort(
    (a, b) => b.length - a.length
  )

  for (const word of sortedWords) {
    if (sentence.includes(word)) return words[word]
  }

  return null
}


// --------------------------------------------------
// 2. UNDERSTAND TRANSACTION IN THREE LANGUAGES
// --------------------------------------------------


function understandTransaction(text) {
  const sentence = text.toLowerCase().trim()

  let type = ''

  const isCredit =
    /credit|udhaar|udh[aā]r|उधार|उधारी|उधारीवर|क्रेडिट/.test(sentence)

  const paymentPattern =
    /payment|paid|pay|payed|give|gives|gave|given|receive|received|collected|collect|दिले|दिला|दिलं|दिली|मिळाले|मिळालं|मिळाली|दिया|दिए|दी|मिले|मिली|भुगतान|जमा|प्राप्त|भरले|भरलं|भरली|परत केले/

  const creditSalePattern =
    /खरेदी|खरीदा|खरीदे|घेतले|घेतला|घेतली|लिया|लिए|लीया|bought|purchased|took/

  const creditDeliveryPattern =
    /(?:माल|वस्तू|सामान).*(?:उधारीवर|उधार|क्रेडिटवर).*(?:दिला|दिले|दिलं|दिली)|(?:उधारीवर|उधार|क्रेडिटवर).*(?:माल|वस्तू|सामान)?.*(?:दिला|दिले|दिलं|दिली)/

  const expensePattern =
    /expense|spent|खर्च|खर्चा|खरेदी केली|खरेदी केले|खरेदी केला|खर्च किया|खर्च किए|खर्च हुई|खरीदारी|purchased|bought vegetables|bought goods/

  const salePattern =
    /sale|sales|विक्री|बिक्री|बेचा|बेची|बेचे|विकले|विकला|विकली|विकल्या|माल विकला/

  // Credit delivery must be checked before payment words like "दिला".
  if (
    isCredit &&
    (creditDeliveryPattern.test(sentence) ||
      creditSalePattern.test(sentence))
  ) {
    type = 'Sale'
  } else if (paymentPattern.test(sentence)) {
    type = 'Payment'
  } else if (expensePattern.test(sentence)) {
    type = 'Expense'
  } else if (salePattern.test(sentence)) {
    type = 'Sale'
  }

  const amount = extractAmount(sentence)

  if (!type || !amount || !Number.isFinite(amount)) return null

  let customerName = ''

  if (type === 'Payment') {
    const patterns = [
      /^\s*(.+?)ने\s+मला/,
      /^\s*(.+?)\s+ने\s+मुझे/,
      /^\s*(.+?)\s+ने\s+\d/,
      /^\s*([a-z][a-z'-]*)\s+(?:paid|pay|payed|give|gives|gave|given|received|receive|collected|collect)\b/i,
    ]

    for (const pattern of patterns) {
      const match = text.match(pattern)
      if (match) {
        customerName = match[1].trim()
        break
      }
    }
  }

  if (type === 'Sale' && isCredit) {
    const patterns = [
      /^\s*([^\s]+?)(?:ला|ना)\s+/,
      /^\s*([a-z][a-z'-]*)\s+(?:bought|purchased|took)\b/i,
      /credit sale to\s+([a-z][a-z'-]*)/i,
      /^\s*(.+?)ने\s+(?:उधारीवर|उधार|क्रेडिटवर)/,
      /^\s*(.+?)\s+ने\s+उधार/,
    ]

    for (const pattern of patterns) {
      const match = text.match(pattern)
      if (match) {
        customerName = match[1].trim()
        break
      }
    }
  }

  return {
    type,
    amount,
    description: text,
    isCredit,
    customerName,
  }
}


// --------------------------------------------------
// 3. TRANSACTION ID
// --------------------------------------------------

function createTransactionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

// --------------------------------------------------
// 4. LOAD SAVED DATA
// --------------------------------------------------

function getSavedData(userId) {
  // Each signed-in account gets a separate temporary browser data store.
  // New accounts start with zero balances and no sample transactions.
  const storageKey = `voicekhataData_${userId}`
  const defaults = {
    sales: 0,
    expenses: 0,
    dues: 0,
    transactions: [],
    customers: [],
    unassignedDues: 0,
    ledgerMigrationV1: true,
    ledgerMigrationV2: true,
  }

  try {
    const saved = localStorage.getItem(storageKey)

    if (saved) {
      const parsed = JSON.parse(saved)

      const customers = Array.isArray(parsed.customers)
        ? parsed.customers.map((customer) => ({
            ...customer,
            balance: Number(customer.balance) || 0,
          }))
        : []

      const oldTransactions = Array.isArray(parsed.transactions)
        ? parsed.transactions
        : defaults.transactions

      const usedTransactionIds = new Set()

      const transactions = oldTransactions.map((transaction) => {
        let uniqueId =
          typeof transaction.id === 'string' && transaction.id.trim()
            ? transaction.id.trim()
            : createTransactionId()

        while (usedTransactionIds.has(uniqueId)) {
          uniqueId = createTransactionId()
        }

        usedTransactionIds.add(uniqueId)

        return {
          ...transaction,
          id: uniqueId,
        }
      })

      let dues = Number(parsed.dues ?? defaults.dues)

      const unassignedDues = Number(
        parsed.unassignedDues ?? defaults.unassignedDues
      )

      let ledgerMigrationV1 = Boolean(parsed.ledgerMigrationV1)
      let ledgerMigrationV2 = Boolean(parsed.ledgerMigrationV2)

      if (!ledgerMigrationV1 && dues === 5000) {
        const rahul = customers.find(
          (customer) => customer.name.toLowerCase() === 'rahul'
        )

        const oldPayment = transactions.find(
          (transaction) =>
            transaction.type === 'Payment' &&
            Number(transaction.amount) === 50 &&
            /rahul/i.test(transaction.name || '')
        )

        if (rahul && rahul.balance === 1500 && oldPayment) {
          rahul.balance += 450
          dues += 450
          oldPayment.customerName = 'Rahul'
          oldPayment.isCredit = false
          oldPayment.appliedAmount = 50
          oldPayment.unassignedApplied = 0
          oldPayment.accountingTracked = true
        }

        ledgerMigrationV1 = true
      }

      if (!ledgerMigrationV2) {
        const rahul = customers.find(
          (customer) => customer.name.toLowerCase() === 'rahul'
        )

        const editedPayment = transactions.find(
          (transaction) =>
            transaction.type === 'Payment' &&
            Number(transaction.amount) === 200 &&
            /rahul/i.test(transaction.name || '')
        )

        if (
          rahul &&
          rahul.balance === 1200 &&
          dues === 4700 &&
          editedPayment
        ) {
          rahul.balance += 600
          dues += 600
          editedPayment.customerName = 'Rahul'
          editedPayment.isCredit = false
          editedPayment.appliedAmount = 200
          editedPayment.unassignedApplied = 0
          editedPayment.accountingTracked = true
        }

        ledgerMigrationV2 = true
      }

      const customerTotal = customers.reduce(
        (total, customer) => total + (Number(customer.balance) || 0),
        0
      )

      return {
        sales: Number(parsed.sales ?? defaults.sales),
        expenses: Number(parsed.expenses ?? defaults.expenses),
        dues,
        transactions,
        customers,
        unassignedDues: Number.isFinite(unassignedDues)
          ? unassignedDues
          : Math.max(0, dues - customerTotal),
        ledgerMigrationV1,
        ledgerMigrationV2,
      }
    }
  } catch (error) {
    console.error('Could not load saved data:', error)
  }

  return { ...defaults }
}

// --------------------------------------------------
// 5. MAIN APP AND STATE
// --------------------------------------------------

function MainApp({ user }) {
  
  const languageLabels = {
    en: 'English',
    mr: 'मराठी',
    hi: 'हिंदी',
  }

  // Dashboard and shared app-shell translations.
  // Internal page keys remain in English so navigation logic is unchanged.
  const dashboardTranslations = {
    en: {
      dashboard: 'Dashboard', transactions: 'Transactions', customers: 'Customers',
      reports: 'Reports', settings: 'Settings', info: 'Info',
      welcome: 'Welcome to VoiceKhata AI!', page: 'page', signOut: 'Sign out',
      brandTagline: 'Your voice-first business assistant',
      sidebarMessage: 'Your business, made simpler with VoiceKhata AI',
      sidebarSteps: 'Speak. Record. Manage.', overview: 'YOUR BUSINESS OVERVIEW',
      businessDashboard: 'Business Dashboard',
      dashboardDescription: 'Manage your shop simply by speaking.', myShop: 'My Shop',
      todaySales: "Today's Sales", salesReceived: 'Money received from sales',
      todayExpenses: "Today's Expenses", moneySpent: 'Money spent today',
      netDifference: 'Net Difference', salesMinusExpenses: 'Sales minus expenses',
      customerDues: 'Customer Dues', pendingPayments: 'Pending customer payments',
      talkToVoiceKhata: 'Talk to VoiceKhata',
      voiceDescription: 'Record sales, expenses and payments using your voice.',
      stop: 'STOP', speak: 'SPEAK', listening: 'Listening to your voice...',
      tapMic: 'Tap the microphone and speak', selectedLanguage: 'Selected language',
      loadingLanguage: 'Loading language preference...', recording: 'Recording',
      recognizedWords: 'Recognized words', confirmTransaction: 'Confirm your transaction',
      type: 'Type', amount: 'Amount', saleType: 'Sale type',
      creditSale: 'Credit sale', normalSale: 'Normal sale',
      customerName: 'Customer name:', enterCustomerName: 'Enter customer name',
      details: 'Details:', confirm: 'Confirm Transaction', cancel: 'Cancel',
      quickActions: 'Quick Actions', viewAllRecords: 'View all records',
      manageCustomerDues: 'Manage customer dues',
      viewBusinessSummary: 'View business summary',
      profile: 'Profile', profileTitle: 'Your Profile', profileSubtitle: 'Account information and preferences',
      accountEmail: 'Registered Email', applicationPreferences: 'APPLICATION PREFERENCES',
      settingsTitle: 'Settings', settingsDescription: 'Manage your application preferences.',
      languageSetting: 'Application Language', languageHelp: 'Choose the language used throughout VoiceKhata AI.',
      saveLanguage: 'Save Language', languageSaved: 'Language preference saved successfully.',
      languageSaveFailed: 'Could not save language preference. Please try again.',
      appSettings: 'Application Settings', supportedLanguages: 'Supported Languages',
      voiceRecognition: 'Voice Recognition', poweredSarvam: 'Powered by Sarvam AI',
      dataStorage: 'Data Storage', storageDescription: 'Saved to your private Firebase cloud account and cached in this browser.',
      businessRecords: 'BUSINESS RECORDS', allTransactions: 'All Transactions',
      transactionDescription: 'View, edit and delete your transaction records.', records: 'Records',
      recentTransactions: 'Recent Transactions', noTransactions: 'No transactions recorded yet.',
      select: 'Select', description: 'Description', action: 'Action', customer: 'Customer',
      businessTransaction: 'Business transaction', edit: 'Edit', selectedTransactions: 'transaction(s) selected',
      deleteSelected: 'Delete Selected', customerManagement: 'CUSTOMER MANAGEMENT',
      customersAndDues: 'Customers & Outstanding Dues', customerDescription: 'Manage customer balances and recorded dues.',
      addCustomer: 'Add Customer', customerNameLabel: 'Customer name', openingBalance: 'Opening outstanding balance (₹)',
      exampleKrishna: 'e.g. Krishna', enterAmountZero: 'Enter amount or leave blank for 0',
      assignDues: 'Assign this amount from previously recorded unassigned dues', available: 'available',
      customerWiseDues: 'Customer-wise Dues', noCreditSales: 'No customer credit sales recorded yet.',
      outstandingBalance: 'Outstanding balance', previousDues: 'Previously recorded dues',
      customerNotAssigned: 'Customer not assigned', totalOutstanding: 'Total Outstanding Dues',
      selectedCustomers: 'customer(s) selected', businessAnalytics: 'BUSINESS ANALYTICS',
      businessReports: 'Business Reports', reportsDescription: 'Overview of your currently recorded totals.',
      reportPeriod: 'Report Period', today: 'Today', thisWeek: 'This Week', thisMonth: 'This Month', allTime: 'All Time',
      totalSales: 'Total Sales', totalExpenses: 'Total Expenses', businessSummary: 'Business Summary',
      currentTotals: 'Current totals', sales: 'Sales', expenses: 'Expenses',
      reportNote: 'These bars compare current totals. They are not historical reports.',
      sale: 'Sale', expense: 'Expense', payment: 'Payment', customerPrefix: 'Customer:', help: 'Help'
    },
    mr: {
      dashboard: 'मुख्य पान', transactions: 'व्यवहार', customers: 'ग्राहक',
      reports: 'अहवाल', settings: 'सेटिंग्ज', info: 'माहिती',
      welcome: 'VoiceKhata AI मध्ये आपले स्वागत आहे!', page: 'पान',
      signOut: 'बाहेर पडा', brandTagline: 'तुमचा आवाजावर आधारित व्यवसाय सहाय्यक',
      sidebarMessage: 'VoiceKhata AI सह तुमचा व्यवसाय अधिक सोपा करा',
      sidebarSteps: 'बोला. नोंदवा. व्यवस्थापित करा.',
      overview: 'तुमच्या व्यवसायाचा आढावा', businessDashboard: 'व्यवसाय डॅशबोर्ड',
      dashboardDescription: 'फक्त बोलून तुमचे दुकान व्यवस्थापित करा.',
      myShop: 'माझे दुकान', todaySales: 'आजची विक्री',
      salesReceived: 'विक्रीतून मिळालेली रक्कम', todayExpenses: 'आजचा खर्च',
      moneySpent: 'आज झालेला खर्च', netDifference: 'निव्वळ फरक',
      salesMinusExpenses: 'विक्री वजा खर्च', customerDues: 'ग्राहकांची येणी',
      pendingPayments: 'ग्राहकांकडून येणे बाकी असलेली रक्कम',
      talkToVoiceKhata: 'VoiceKhata शी बोला',
      voiceDescription: 'तुमच्या आवाजाने विक्री, खर्च आणि पेमेंटची नोंद करा.',
      stop: 'थांबा', speak: 'बोला', listening: 'तुमचा आवाज ऐकत आहे...',
      tapMic: 'मायक्रोफोन दाबा आणि बोला', selectedLanguage: 'निवडलेली भाषा',
      loadingLanguage: 'भाषेची पसंती लोड होत आहे...', recording: 'रेकॉर्डिंग सुरू आहे',
      recognizedWords: 'ओळखलेले शब्द', confirmTransaction: 'तुमचा व्यवहार निश्चित करा',
      type: 'प्रकार', amount: 'रक्कम', saleType: 'विक्रीचा प्रकार',
      creditSale: 'उधारीची विक्री', normalSale: 'सामान्य विक्री',
      customerName: 'ग्राहकाचे नाव:', enterCustomerName: 'ग्राहकाचे नाव टाका',
      details: 'तपशील:', confirm: 'व्यवहार निश्चित करा', cancel: 'रद्द करा',
      quickActions: 'जलद कृती', viewAllRecords: 'सर्व नोंदी पहा',
      manageCustomerDues: 'ग्राहकांची येणी व्यवस्थापित करा',
      viewBusinessSummary: 'व्यवसायाचा सारांश पहा',
      profile: 'प्रोफाइल', profileTitle: 'तुमचे प्रोफाइल', profileSubtitle: 'खाते माहिती आणि प्राधान्ये',
      accountEmail: 'नोंदणीकृत ईमेल', applicationPreferences: 'ॲपच्या प्राधान्यक्रम',
      settingsTitle: 'सेटिंग्ज', settingsDescription: 'ॲपची प्राधान्ये व्यवस्थापित करा.',
      languageSetting: 'ॲपची भाषा', languageHelp: 'VoiceKhata AI मध्ये वापरली जाणारी भाषा निवडा.',
      saveLanguage: 'भाषा जतन करा', languageSaved: 'भाषेची पसंती यशस्वीरित्या जतन झाली.',
      languageSaveFailed: 'भाषेची पसंती जतन करता आली नाही. पुन्हा प्रयत्न करा.',
      appSettings: 'ॲप सेटिंग्ज', supportedLanguages: 'समर्थित भाषा',
      voiceRecognition: 'आवाज ओळख', poweredSarvam: 'Sarvam AI द्वारे समर्थित',
      dataStorage: 'डेटा साठवण', storageDescription: 'तुमच्या खाजगी Firebase क्लाउड खात्यात जतन केला जातो आणि या ब्राउझरमध्येही उपलब्ध असतो.',
      businessRecords: 'व्यवसायाच्या नोंदी', allTransactions: 'सर्व व्यवहार',
      transactionDescription: 'तुमच्या व्यवहारांच्या नोंदी पहा, संपादित करा आणि हटवा.', records: 'नोंदी',
      recentTransactions: 'अलीकडील व्यवहार', noTransactions: 'अद्याप कोणतेही व्यवहार नोंदवलेले नाहीत.',
      select: 'निवडा', description: 'तपशील', action: 'कृती', customer: 'ग्राहक',
      businessTransaction: 'व्यवसायाचा व्यवहार', edit: 'संपादित करा', selectedTransactions: 'व्यवहार निवडले',
      deleteSelected: 'निवडलेले हटवा', customerManagement: 'ग्राहक व्यवस्थापन',
      customersAndDues: 'ग्राहक आणि बाकी येणी', customerDescription: 'ग्राहकांची शिल्लक आणि नोंदवलेली येणी व्यवस्थापित करा.',
      addCustomer: 'ग्राहक जोडा', customerNameLabel: 'ग्राहकाचे नाव', openingBalance: 'सुरुवातीची बाकी रक्कम (₹)',
      exampleKrishna: 'उदा. कृष्णा', enterAmountZero: 'रक्कम टाका किंवा ० साठी रिकामे ठेवा',
      assignDues: 'ही रक्कम आधीच्या विनानियुक्त येण्यांमधून जोडा', available: 'उपलब्ध',
      customerWiseDues: 'ग्राहकनिहाय येणी', noCreditSales: 'अद्याप ग्राहकांची उधारीची विक्री नोंदवलेली नाही.',
      outstandingBalance: 'बाकी शिल्लक', previousDues: 'पूर्वी नोंदवलेली येणी',
      customerNotAssigned: 'ग्राहक नियुक्त केलेला नाही', totalOutstanding: 'एकूण बाकी येणी',
      selectedCustomers: 'ग्राहक निवडले', businessAnalytics: 'व्यवसाय विश्लेषण',
      businessReports: 'व्यवसाय अहवाल', reportsDescription: 'सध्या नोंदवलेल्या एकूण रकमेचा आढावा.',
      reportPeriod: 'अहवाल कालावधी', today: 'आज', thisWeek: 'या आठवड्यात', thisMonth: 'या महिन्यात', allTime: 'सर्व कालावधी',
      totalSales: 'एकूण विक्री', totalExpenses: 'एकूण खर्च', businessSummary: 'व्यवसायाचा सारांश',
      currentTotals: 'सध्याची एकूण रक्कम', sales: 'विक्री', expenses: 'खर्च',
      reportNote: 'हे आलेख सध्याच्या एकूण रकमेची तुलना करतात. हे ऐतिहासिक अहवाल नाहीत.',
      sale: 'विक्री', expense: 'खर्च', payment: 'पेमेंट', customerPrefix: 'ग्राहक:', help: 'मदत'
    },
    hi: {
      dashboard: 'डैशबोर्ड', transactions: 'लेन-देन', customers: 'ग्राहक',
      reports: 'रिपोर्ट', settings: 'सेटिंग्स', info: 'जानकारी',
      welcome: 'VoiceKhata AI में आपका स्वागत है!', page: 'पेज',
      signOut: 'साइन आउट', brandTagline: 'आपका आवाज़-आधारित बिज़नेस सहायक',
      sidebarMessage: 'VoiceKhata AI के साथ अपना व्यवसाय आसान बनाएं',
      sidebarSteps: 'बोलें। दर्ज करें। प्रबंधित करें।',
      overview: 'आपके व्यवसाय का अवलोकन', businessDashboard: 'बिज़नेस डैशबोर्ड',
      dashboardDescription: 'सिर्फ बोलकर अपनी दुकान संभालें।', myShop: 'मेरी दुकान',
      todaySales: 'आज की बिक्री', salesReceived: 'बिक्री से प्राप्त राशि',
      todayExpenses: 'आज का खर्च', moneySpent: 'आज खर्च की गई राशि',
      netDifference: 'शुद्ध अंतर', salesMinusExpenses: 'बिक्री में से खर्च घटाकर',
      customerDues: 'ग्राहकों से बकाया',
      pendingPayments: 'ग्राहकों से मिलने वाली बाकी राशि',
      talkToVoiceKhata: 'VoiceKhata से बात करें',
      voiceDescription: 'अपनी आवाज़ से बिक्री, खर्च और भुगतान दर्ज करें।',
      stop: 'रोकें', speak: 'बोलें', listening: 'आपकी आवाज़ सुनी जा रही है...',
      tapMic: 'माइक्रोफ़ोन दबाएं और बोलें', selectedLanguage: 'चुनी गई भाषा',
      loadingLanguage: 'भाषा की पसंद लोड हो रही है...', recording: 'रिकॉर्डिंग जारी है',
      recognizedWords: 'पहचाने गए शब्द', confirmTransaction: 'लेन-देन की पुष्टि करें',
      type: 'प्रकार', amount: 'राशि', saleType: 'बिक्री का प्रकार',
      creditSale: 'उधार बिक्री', normalSale: 'सामान्य बिक्री',
      customerName: 'ग्राहक का नाम:', enterCustomerName: 'ग्राहक का नाम दर्ज करें',
      details: 'विवरण:', confirm: 'लेन-देन की पुष्टि करें', cancel: 'रद्द करें',
      quickActions: 'त्वरित कार्रवाइयां', viewAllRecords: 'सभी रिकॉर्ड देखें',
      manageCustomerDues: 'ग्राहकों का बकाया संभालें',
      viewBusinessSummary: 'व्यवसाय का सारांश देखें',
      profile: 'प्रोफ़ाइल', profileTitle: 'आपकी प्रोफ़ाइल', profileSubtitle: 'खाता जानकारी और प्राथमिकताएँ',
      accountEmail: 'पंजीकृत ईमेल', applicationPreferences: 'ऐप प्राथमिकताएँ',
      settingsTitle: 'सेटिंग्स', settingsDescription: 'अपनी ऐप प्राथमिकताएँ प्रबंधित करें।',
      languageSetting: 'ऐप की भाषा', languageHelp: 'VoiceKhata AI में उपयोग की जाने वाली भाषा चुनें।',
      saveLanguage: 'भाषा सहेजें', languageSaved: 'भाषा प्राथमिकता सफलतापूर्वक सहेजी गई।',
      languageSaveFailed: 'भाषा प्राथमिकता सहेजी नहीं जा सकी। कृपया फिर कोशिश करें।',
      appSettings: 'ऐप सेटिंग्स', supportedLanguages: 'समर्थित भाषाएँ',
      voiceRecognition: 'आवाज़ पहचान', poweredSarvam: 'Sarvam AI द्वारा संचालित',
      dataStorage: 'डेटा संग्रहण', storageDescription: 'आपके निजी Firebase क्लाउड खाते में सहेजा जाता है और इस ब्राउज़र में कैश रहता है।',
      businessRecords: 'व्यवसाय रिकॉर्ड', allTransactions: 'सभी लेन-देन',
      transactionDescription: 'अपने लेन-देन रिकॉर्ड देखें, संपादित करें और हटाएँ।', records: 'रिकॉर्ड',
      recentTransactions: 'हाल के लेन-देन', noTransactions: 'अभी तक कोई लेन-देन दर्ज नहीं किया गया है।',
      select: 'चुनें', description: 'विवरण', action: 'कार्रवाई', customer: 'ग्राहक',
      businessTransaction: 'व्यावसायिक लेन-देन', edit: 'संपादित करें', selectedTransactions: 'लेन-देन चुने गए',
      deleteSelected: 'चुने हुए हटाएँ', customerManagement: 'ग्राहक प्रबंधन',
      customersAndDues: 'ग्राहक और बकाया राशि', customerDescription: 'ग्राहक शेष और दर्ज बकाया प्रबंधित करें।',
      addCustomer: 'ग्राहक जोड़ें', customerNameLabel: 'ग्राहक का नाम', openingBalance: 'शुरुआती बकाया राशि (₹)',
      exampleKrishna: 'जैसे कृष्णा', enterAmountZero: 'राशि दर्ज करें या 0 के लिए खाली छोड़ें',
      assignDues: 'यह राशि पहले से दर्ज बिना-आवंटित बकाया से जोड़ें', available: 'उपलब्ध',
      customerWiseDues: 'ग्राहक-वार बकाया', noCreditSales: 'अभी तक ग्राहक की उधार बिक्री दर्ज नहीं है।',
      outstandingBalance: 'बकाया शेष', previousDues: 'पहले से दर्ज बकाया',
      customerNotAssigned: 'ग्राहक आवंटित नहीं', totalOutstanding: 'कुल बकाया राशि',
      selectedCustomers: 'ग्राहक चुने गए', businessAnalytics: 'व्यवसाय विश्लेषण',
      businessReports: 'व्यवसाय रिपोर्ट', reportsDescription: 'वर्तमान में दर्ज कुल राशियों का अवलोकन।',
      reportPeriod: 'रिपोर्ट अवधि', today: 'आज', thisWeek: 'इस सप्ताह', thisMonth: 'इस महीने', allTime: 'सभी समय',
      totalSales: 'कुल बिक्री', totalExpenses: 'कुल खर्च', businessSummary: 'व्यवसाय सारांश',
      currentTotals: 'वर्तमान कुल', sales: 'बिक्री', expenses: 'खर्च',
      reportNote: 'ये बार वर्तमान कुल की तुलना करते हैं। ये ऐतिहासिक रिपोर्ट नहीं हैं।',
      sale: 'बिक्री', expense: 'खर्च', payment: 'भुगतान', customerPrefix: 'ग्राहक:'
    }
  }

  const dt = (key) =>
    dashboardTranslations[preferredLanguage]?.[key] ??
    dashboardTranslations.en[key] ??
    key


  const localizeMessage = (value) => {
    if (!value) return value
    const messageTranslations = {
      'Transaction confirmed and saved!': { mr: 'व्यवहार निश्चित करून जतन केला!', hi: 'लेन-देन की पुष्टि करके सहेज लिया गया!' },
      'Please enter the customer name.': { mr: 'कृपया ग्राहकाचे नाव टाका.', hi: 'कृपया ग्राहक का नाम दर्ज करें।' },
      'Please enter a valid opening balance.': { mr: 'कृपया सुरुवातीची योग्य शिल्लक रक्कम टाका.', hi: 'कृपया सही शुरुआती शेष राशि दर्ज करें।' },
      'Please select at least one customer.': { mr: 'कृपया किमान एक ग्राहक निवडा.', hi: 'कृपया कम से कम एक ग्राहक चुनें।' },
      'Please select at least one transaction.': { mr: 'कृपया किमान एक व्यवहार निवडा.', hi: 'कृपया कम से कम एक लेन-देन चुनें।' },
      'Please enter valid transaction details and amount.': { mr: 'कृपया व्यवहाराचा योग्य तपशील आणि रक्कम टाका.', hi: 'कृपया लेन-देन का सही विवरण और राशि दर्ज करें।' },
      'Customer not found. No changes made.': { mr: 'ग्राहक सापडला नाही. कोणताही बदल केलेला नाही.', hi: 'ग्राहक नहीं मिला। कोई बदलाव नहीं किया गया।' },
      'Transaction cancelled. Nothing was saved.': { mr: 'व्यवहार रद्द केला. काहीही जतन केलेले नाही.', hi: 'लेन-देन रद्द किया गया। कुछ भी सहेजा नहीं गया।' },
      'No audio was recorded. Please try again.': { mr: 'आवाज रेकॉर्ड झाला नाही. पुन्हा प्रयत्न करा.', hi: 'कोई ऑडियो रिकॉर्ड नहीं हुआ। कृपया फिर कोशिश करें।' },
      'Sending recording to Sarvam AI...': { mr: 'रेकॉर्डिंग Sarvam AI कडे पाठवत आहे...', hi: 'रिकॉर्डिंग Sarvam AI को भेजी जा रही है...' },
      'Requesting microphone permission...': { mr: 'मायक्रोफोनची परवानगी मागत आहे...', hi: 'माइक्रोफ़ोन की अनुमति माँगी जा रही है...' },
      'Could not sign out. Please try again.': { mr: 'बाहेर पडता आले नाही. पुन्हा प्रयत्न करा.', hi: 'साइन आउट नहीं हो सका। कृपया फिर कोशिश करें।' },
      'Warning: Your data could not be saved in this browser.': { mr: 'सूचना: तुमचा डेटा या ब्राउझरमध्ये जतन करता आला नाही.', hi: 'चेतावनी: आपका डेटा इस ब्राउज़र में सहेजा नहीं जा सका।' },
    }
    return messageTranslations[value]?.[preferredLanguage] || value
  }

  const storageKey = `voicekhataData_${user.uid}`
  const [initialData] = useState(() => getSavedData(user.uid))
  const [cloudDataLoaded, setCloudDataLoaded] = useState(false)

  const [activePage, setActivePage] = useState('Profile')
const [reportPeriod, setReportPeriod] = useState('All Time')

// Account preferred language
const [preferredLanguage, setPreferredLanguage] = useState('en')
const [languageLoaded, setLanguageLoaded] = useState(false)


  const [listening, setListening] = useState(false)
  const [, setDetectedLanguage] = useState('')

  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])
  const streamRef = useRef(null)

  const [transcript, setTranscript] = useState('')
  const [message, setMessage] = useState('')
  const [draft, setDraft] = useState(null)

  const [sales, setSales] = useState(initialData.sales)
  const [expenses, setExpenses] = useState(initialData.expenses)
  const [dues, setDues] = useState(initialData.dues)

  const [transactions, setTransactions] = useState(
    initialData.transactions
  )

  const [selectedTransactions, setSelectedTransactions] = useState([])
  const [customers, setCustomers] = useState(initialData.customers)
  const [selectedCustomers, setSelectedCustomers] = useState([])
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCustomerBalance, setNewCustomerBalance] = useState('')
  const [assignFromUnassigned, setAssignFromUnassigned] = useState(true)

  const [unassignedDues, setUnassignedDues] = useState(
    initialData.unassignedDues
  )

  const [ledgerMigrationV1] = useState(initialData.ledgerMigrationV1)
  const [ledgerMigrationV2] = useState(initialData.ledgerMigrationV2)

useEffect(() => {
  let cancelled = false

  async function loadPreferredLanguage() {
    try {
      const userDoc = await getDoc(doc(db, 'users', user.uid))

      if (!cancelled) {
        const savedLanguage = userDoc.exists()
          ? userDoc.data().preferredLanguage
          : 'en'

        setPreferredLanguage(
          ['en', 'mr', 'hi'].includes(savedLanguage)
            ? savedLanguage
            : 'en'
        )
      }
    } catch (error) {
      console.error('Language loading error:', error)

      if (!cancelled) {
        setPreferredLanguage('en')
      }
    } finally {
      if (!cancelled) {
        setLanguageLoaded(true)
      }
    }
  }

  loadPreferredLanguage()

  return () => {
    cancelled = true
  }
}, [user.uid])


  async function changePreferredLanguage(nextLanguage) {
    if (!['en', 'mr', 'hi'].includes(nextLanguage)) return
    const previousLanguage = preferredLanguage
    setPreferredLanguage(nextLanguage)
    try {
      await setDoc(
        doc(db, 'users', user.uid),
        { preferredLanguage: nextLanguage },
        { merge: true }
      )
      setMessage(dashboardTranslations[nextLanguage].languageSaved)
    } catch (error) {
      console.error('Language preference save error:', error)
      setPreferredLanguage(previousLanguage)
      setMessage(dashboardTranslations[previousLanguage].languageSaveFailed)
    }
  }


  // --------------------------------------------------
  // LOAD ACCOUNT DATA FROM FIRESTORE
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false

    async function loadCloudData() {
      try {
        const accountDataRef = doc(db, 'users', user.uid, 'appData', 'main')
        const snapshot = await getDoc(accountDataRef)

        if (cancelled) return

        if (snapshot.exists()) {
          const cloudData = snapshot.data()

          setSales(Number(cloudData.sales) || 0)
          setExpenses(Number(cloudData.expenses) || 0)
          setDues(Number(cloudData.dues) || 0)
          setTransactions(
            Array.isArray(cloudData.transactions) ? cloudData.transactions : []
          )
          setCustomers(
            Array.isArray(cloudData.customers)
              ? cloudData.customers.map((customer) => ({
                  ...customer,
                  balance: Number(customer.balance) || 0,
                }))
              : []
          )
          setUnassignedDues(Number(cloudData.unassignedDues) || 0)
        } else {
          // First-time cloud setup: migrate this account's existing local data.
          // New accounts have empty local data, so they start with zero balances.
          await setDoc(accountDataRef, {
            sales: initialData.sales,
            expenses: initialData.expenses,
            dues: initialData.dues,
            transactions: initialData.transactions,
            customers: initialData.customers,
            unassignedDues: initialData.unassignedDues,
            ledgerMigrationV1: initialData.ledgerMigrationV1,
            ledgerMigrationV2: initialData.ledgerMigrationV2,
          })
        }

        if (!cancelled) setCloudDataLoaded(true)
      } catch (error) {
        console.error('Could not load account data from Firestore:', error)
        if (!cancelled) {
          setMessage(
            'Cloud data could not be loaded. Check your internet connection and Firebase rules, then refresh. Your local data has not been uploaded.'
          )
        }
      }
    }

    loadCloudData()

    return () => {
      cancelled = true
    }
  }, [user.uid, initialData])

  // --------------------------------------------------
  // SAVE DATA IN LOCAL STORAGE
  // --------------------------------------------------
useEffect(() => {
    try {
      const data = {
        sales,
        expenses,
        dues,
        transactions,
        customers,
        unassignedDues,
        ledgerMigrationV1,
        ledgerMigrationV2,
      }

      localStorage.setItem(storageKey, JSON.stringify(data))
        } catch (error) {
      console.error('Could not save data:', error)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Preserve the storage failure warning.
      setMessage('Warning: Your data could not be saved in this browser.')
    }
  }, [
    sales,
    expenses,
    dues,
    transactions,
    customers,
    unassignedDues,
    ledgerMigrationV1,
    ledgerMigrationV2,
    storageKey,
  ])

  // --------------------------------------------------
  // SAVE ACCOUNT DATA TO FIRESTORE
  // --------------------------------------------------

  useEffect(() => {
    if (!cloudDataLoaded) return

    const accountDataRef = doc(db, 'users', user.uid, 'appData', 'main')
    const data = {
      sales,
      expenses,
      dues,
      transactions,
      customers,
      unassignedDues,
      ledgerMigrationV1,
      ledgerMigrationV2,
      updatedAt: new Date().toISOString(),
    }

    setDoc(accountDataRef, data).catch((error) => {
      console.error('Could not save account data to Firestore:', error)
      setMessage(
        'Cloud save failed. Check your internet connection. Keep this page open and try again.'
      )
    })
  }, [
    cloudDataLoaded,
    user.uid,
    sales,
    expenses,
    dues,
    transactions,
    customers,
    unassignedDues,
    ledgerMigrationV1,
    ledgerMigrationV2,
  ])

  // --------------------------------------------------
  // 6. SARVAM AI VOICE RECOGNITION
  // --------------------------------------------------

  async function handleVoiceInput() {
    if (listening) {
      mediaRecorderRef.current?.stop()
      return
    }

    if (
      !navigator.mediaDevices?.getUserMedia ||
      !window.MediaRecorder
    ) {
      setMessage(
        'Microphone recording is not supported in this browser. Please use Google Chrome.'
      )
      return
    }

    try {
      setTranscript('')
      setDetectedLanguage('')
      setDraft(null)
      setMessage('Requesting microphone permission...')

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      })

      streamRef.current = stream

      const mimeType = MediaRecorder.isTypeSupported(
        'audio/webm;codecs=opus'
      )
        ? 'audio/webm;codecs=opus'
        : 'audio/webm'

      const recorder = new MediaRecorder(stream, { mimeType })

      mediaRecorderRef.current = recorder
      audioChunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      recorder.onstop = async () => {
        setListening(false)

        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null

        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || mimeType,
        })

        if (audioBlob.size === 0) {
          setMessage('No audio was recorded. Please try again.')
          return
        }

        setMessage('Sending recording to Sarvam AI...')

        
try {
  const formData = new FormData()

  formData.append('audio', audioBlob, 'voicekhata.webm')

  // Use the language selected during account creation
  formData.append('language_code', preferredLanguage)

  const response = await fetch(
    '/api/transcribe',
    {
      method: 'POST',
      body: formData,
    }
  )

  const data = await response.json()

  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Speech recognition failed.')
  }

  const spokenText = data.transcript || ''

  const languageNames = {
    'en-IN': 'English',
    'mr-IN': 'Marathi',
    'hi-IN': 'Hindi',
  }

  setDetectedLanguage(
    languageNames[data.language_code] || 'Marathi'
  )

  // Continue with your existing transaction understanding logic
  // Keep the remaining existing code below this point

          setTranscript(spokenText)

          const result = understandTransaction(spokenText)

          if (result) {
            setDraft(result)
            setMessage(
              'Please check the recognized words and transaction details before confirming.'
            )
          } else {
            setDraft(null)
            setMessage(
              'Voice recognized, but I could not identify the transaction type or amount. Please try again.'
            )
          }
        } catch (error) {
          console.error('Sarvam error:', error)
          setMessage(
            error.message ||
              'Could not connect to Sarvam. Please try again.'
          )
        }
      }

      recorder.onerror = () => {
        setListening(false)
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        setMessage(
          'Recording failed. Please check your microphone and try again.'
        )
      }

      recorder.start()
      setListening(true)
      setMessage(
        'Recording... Speak your transaction, then click Stop Listening.'
      )
    } catch (error) {
      console.error('Microphone error:', error)
      setListening(false)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      setMessage(
        'Could not access your microphone. Please allow microphone permission and try again.'
      )
    }
  }

  // --------------------------------------------------
  // 7. CONFIRM AND SAVE TRANSACTION
  // --------------------------------------------------

  function confirmTransaction() {
    if (!draft) return

    const customerName = (draft.customerName || '').trim()

    if (
      draft.type === 'Sale' &&
      draft.isCredit &&
      !customerName
    ) {
      setMessage("Please enter the customer's name before confirming.")
      return
    }

    let appliedAmount = 0
    let unassignedApplied = 0

    if (draft.type === 'Sale') {
      setSales((previous) => previous + draft.amount)

      if (draft.isCredit) {
        setCustomers((previous) => {
          const existing = previous.find(
            (customer) =>
              customer.name.toLowerCase() === customerName.toLowerCase()
          )

          if (existing) {
            return previous.map((customer) =>
              customer.name.toLowerCase() === customerName.toLowerCase()
                ? {
                    ...customer,
                    balance: customer.balance + draft.amount,
                  }
                : customer
            )
          }

          return [
            ...previous,
            {
              name: customerName,
              balance: draft.amount,
            },
          ]
        })

        setDues((previous) => previous + draft.amount)
        appliedAmount = draft.amount
      }
    } else if (draft.type === 'Expense') {
      setExpenses((previous) => previous + draft.amount)
    } else if (draft.type === 'Payment') {
      if (customerName) {
        const customer = customers.find(
          (item) =>
            item.name.toLowerCase() === customerName.toLowerCase()
        )

        if (!customer || customer.balance <= 0) {
          setMessage(
            `No outstanding balance found for ${customerName}. Please check the customer name.`
          )
          return
        }

        appliedAmount = Math.min(draft.amount, customer.balance)

        setCustomers((previous) =>
          previous.map((item) =>
            item.name.toLowerCase() === customerName.toLowerCase()
              ? {
                  ...item,
                  balance: item.balance - appliedAmount,
                }
              : item
          )
        )

        setDues((previous) =>
          Math.max(0, previous - appliedAmount)
        )
      } else {
        unassignedApplied = Math.min(draft.amount, unassignedDues)

        setUnassignedDues((previous) =>
          Math.max(0, previous - unassignedApplied)
        )

        setDues((previous) =>
          Math.max(0, previous - unassignedApplied)
        )
      }
    }

    const newTransaction = {
      id: createTransactionId(),
      transactionDate: getLocalDateKey(),
      name: draft.description,
      type: draft.type,
      amount: draft.amount,
      customerName,
      isCredit: Boolean(draft.isCredit),
      appliedAmount,
      unassignedApplied,
      accountingTracked: true,
    }

    setTransactions((previous) => [
      newTransaction,
      ...previous,
    ])

    setSelectedTransactions([])
    setMessage('Transaction confirmed and saved!')
    setDraft(null)
  }

  function addCustomer() {
    const name = newCustomerName.trim()
    const openingBalance = Number(newCustomerBalance || 0)
    const useExistingUnassigned = assignFromUnassigned && unassignedDues > 0

    if (!name) {
      setMessage('Please enter the customer name.')
      return
    }

    if (!Number.isFinite(openingBalance) || openingBalance < 0) {
      setMessage('Please enter a valid opening balance.')
      return
    }

    const existingCustomer = customers.find(
      (customer) => customer.name.trim().toLowerCase() === name.toLowerCase()
    )

    if (existingCustomer) {
      setMessage(`${name} already exists in your customer list.`)
      return
    }

    if (useExistingUnassigned && openingBalance > unassignedDues) {
      setMessage(
        `Only ₹${unassignedDues.toLocaleString('en-IN')} is available in unassigned dues.`
      )
      return
    }

    setCustomers((previous) => [
      ...previous,
      { name, balance: openingBalance },
    ])

    if (openingBalance > 0) {
      if (useExistingUnassigned) {
        // Move existing dues to this customer without changing total dues.
        setUnassignedDues((previous) =>
          Math.max(0, previous - openingBalance)
        )
      } else {
        // Add a new opening balance to the business's total outstanding dues.
        setDues((previous) => previous + openingBalance)
      }
    }

    setNewCustomerName('')
    setNewCustomerBalance('')
    setAssignFromUnassigned(true)
    setMessage(`Customer ${name} added successfully.`)
  }

  function cancelTransaction() {
    setDraft(null)
    setMessage('Transaction cancelled. Nothing was saved.')
  }

  // --------------------------------------------------
  // 8. DELETE SELECTED CUSTOMERS
  // --------------------------------------------------

  function deleteSelectedCustomers() {
    if (selectedCustomers.length === 0) {
      setMessage('Please select at least one customer.')
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete ${selectedCustomers.length} selected customer(s) and their transaction history? This action cannot be undone.`
    )

    if (!confirmed) return

    const selectedNames = selectedCustomers.map((name) =>
      name.trim().toLowerCase()
    )

    const removedTransactions = transactions.filter(
      (transaction) =>
        transaction.customerName &&
        selectedNames.includes(
          transaction.customerName.trim().toLowerCase()
        )
    )

    const removedCreditSales = removedTransactions
      .filter(
        (transaction) =>
          transaction.type === 'Sale' && transaction.isCredit
      )
      .reduce(
        (total, transaction) =>
          total + Number(transaction.amount || 0),
        0
      )

    const remainingCustomers = customers.filter(
      (customer) =>
        !selectedNames.includes(customer.name.trim().toLowerCase())
    )

    const remainingTransactions = transactions.filter(
      (transaction) =>
        !(
          transaction.customerName &&
          selectedNames.includes(
            transaction.customerName.trim().toLowerCase()
          )
        )
    )

    const remainingCustomerDues = remainingCustomers.reduce(
      (total, customer) =>
        total + Math.max(0, Number(customer.balance) || 0),
      0
    )

    setCustomers(remainingCustomers)
    setTransactions(remainingTransactions)

    setSales((previous) =>
      Math.max(0, previous - removedCreditSales)
    )

    setDues(unassignedDues + remainingCustomerDues)

    setSelectedCustomers([])
    setSelectedTransactions([])

    setMessage(
      'Selected customers and their recorded transaction history have been deleted.'
    )
  }

  // --------------------------------------------------
  // 9. DELETE SELECTED RECENT TRANSACTIONS
  // --------------------------------------------------

  function deleteSelectedTransactions() {
    if (selectedTransactions.length === 0) {
      setMessage('Please select at least one transaction.')
      return
    }

    const selectedSet = new Set(selectedTransactions)

    const selectedItems = transactions.filter((item) =>
      selectedSet.has(item.id)
    )

    const selectedCreditCustomers = selectedItems
      .filter(
        (item) =>
          item.accountingTracked &&
          item.type === 'Sale' &&
          item.isCredit &&
          item.customerName
      )
      .map((item) => item.customerName.toLowerCase())

    for (const customerKey of selectedCreditCustomers) {
      const relatedItems = transactions.filter(
        (item) =>
          item.accountingTracked &&
          item.customerName &&
          item.customerName.toLowerCase() === customerKey
      )

      const hasUnselectedRelatedItem = relatedItems.some(
        (item) => !selectedSet.has(item.id)
      )

      if (hasUnselectedRelatedItem) {
        setMessage(
          `To safely delete a credit sale for ${customerKey}, select all of that customer's recorded transactions together.`
        )
        return
      }
    }

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete ${selectedItems.length} selected transaction(s)?`
    )

    if (!confirmed) return

    let nextSales = sales
    let nextExpenses = expenses
    let nextDues = dues
    let nextUnassignedDues = unassignedDues

    let nextCustomers = customers.map((customer) => ({
      ...customer,
    }))

    let hasOlderRecords = false

    selectedItems.forEach((item) => {
      if (!item.accountingTracked) {
        hasOlderRecords = true
        return
      }

      if (item.type === 'Sale') {
        nextSales = Math.max(
          0,
          nextSales - Number(item.amount || 0)
        )

        if (item.isCredit && item.customerName) {
          const applied = Number(
            item.appliedAmount ?? item.amount ?? 0
          )

          nextDues -= applied

          nextCustomers = nextCustomers.map((customer) =>
            customer.name.toLowerCase() ===
            item.customerName.toLowerCase()
              ? {
                  ...customer,
                  balance: customer.balance - applied,
                }
              : customer
          )
        }
      } else if (item.type === 'Expense') {
        nextExpenses = Math.max(
          0,
          nextExpenses - Number(item.amount || 0)
        )
      } else if (item.type === 'Payment') {
        const applied = Number(item.appliedAmount || 0)
        const unassigned = Number(item.unassignedApplied || 0)

        if (item.customerName && applied > 0) {
          nextDues += applied

          nextCustomers = nextCustomers.map((customer) =>
            customer.name.toLowerCase() ===
            item.customerName.toLowerCase()
              ? {
                  ...customer,
                  balance: customer.balance + applied,
                }
              : customer
          )
        } else if (unassigned > 0) {
          nextDues += unassigned
          nextUnassignedDues += unassigned
        }
      }
    })

    setSales(nextSales)
    setExpenses(nextExpenses)
    setDues(Math.max(0, nextDues))
    setCustomers(nextCustomers)
    setUnassignedDues(nextUnassignedDues)

    setTransactions((previous) =>
      previous.filter((item) => !selectedSet.has(item.id))
    )

    setSelectedTransactions([])

    setMessage(
      hasOlderRecords
        ? 'Selected transactions deleted. Older records were removed from history only; their balances were not changed.'
        : 'Selected transactions deleted and related balances updated.'
    )
  }

  // --------------------------------------------------
  // 10. EDIT TRANSACTION AND UPDATE BALANCES
  // --------------------------------------------------

  function editTransaction(index) {
    const item = transactions[index]

    if (!item) return

    // Older transactions: edit history only.
    // Do not change balances because their original ledger details
    // were not saved.

    if (!item.accountingTracked) {
      const confirmed = window.confirm(
        'This is an older transaction. You can edit its description and amount, but dashboard balances will remain unchanged because its original accounting details are unavailable. Continue?'
      )

      if (!confirmed) return

      const updatedName = window.prompt(
        'Enter corrected transaction details:',
        item.name
      )

      if (updatedName === null) return

      const updatedAmount = window.prompt(
        'Enter corrected amount:',
        String(item.amount)
      )

      if (updatedAmount === null) return

      const amount = Number(
        updatedAmount.replace(/,/g, '').trim()
      )

      if (
        !updatedName.trim() ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        setMessage('Please enter valid transaction details and amount.')
        return
      }

      setTransactions((previous) =>
        previous.map((transaction) =>
          transaction.id === item.id
            ? {
                ...transaction,
                name: updatedName.trim(),
                amount,
              }
            : transaction
        )
      )

      setMessage(
        'Older transaction updated in history. Dashboard balances were not changed.'
      )

      return
    }

    // Balance-aware editing for new transactions.

    const updatedName = window.prompt(
      'Enter corrected transaction details:',
      item.name
    )

    if (updatedName === null) return

    const updatedAmount = window.prompt(
      'Enter corrected amount:',
      String(item.amount)
    )

    if (updatedAmount === null) return

    const amount = Number(
      updatedAmount.replace(/,/g, '').trim()
    )

    if (
      !updatedName.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setMessage('Please enter valid transaction details and amount.')
      return
    }

    if (item.type === 'Payment') {
      const customerKey = (item.customerName || '').toLowerCase()

      const oldApplied = Number(
        item.appliedAmount ?? item.amount
      )

      if (customerKey) {
        const customer = customers.find(
          (entry) => entry.name.toLowerCase() === customerKey
        )

        if (!customer) {
          setMessage('Customer not found. No changes made.')
          return
        }

        const availableBalance = customer.balance + oldApplied
        const newApplied = Math.min(amount, availableBalance)
        const difference = oldApplied - newApplied

        setCustomers((previous) =>
          previous.map((entry) =>
            entry.name.toLowerCase() === customerKey
              ? {
                  ...entry,
                  balance: entry.balance + difference,
                }
              : entry
          )
        )

        setDues((previous) => previous + difference)

        setTransactions((previous) =>
          previous.map((transaction) =>
            transaction.id === item.id
              ? {
                  ...transaction,
                  name: updatedName.trim(),
                  amount,
                  appliedAmount: newApplied,
                  accountingTracked: true,
                }
              : transaction
          )
        )
      } else {
        const oldUnassignedApplied = Number(
          item.unassignedApplied ?? 0
        )

        const availableBalance =
          unassignedDues + oldUnassignedApplied

        const newApplied = Math.min(amount, availableBalance)
        const difference = oldUnassignedApplied - newApplied

        setUnassignedDues((previous) => previous + difference)
        setDues((previous) => previous + difference)

        setTransactions((previous) =>
          previous.map((transaction) =>
            transaction.id === item.id
              ? {
                  ...transaction,
                  name: updatedName.trim(),
                  amount,
                  unassignedApplied: newApplied,
                  accountingTracked: true,
                }
              : transaction
          )
        )
      }

      setMessage(
        'Payment and customer balances updated successfully!'
      )
      return
    }

    let nextSales = sales
    let nextExpenses = expenses
    let nextDues = dues

    let nextCustomers = customers.map((customer) => ({
      ...customer,
    }))

    let nextAppliedAmount = 0
    const customerKey = (item.customerName || '').toLowerCase()

    if (item.type === 'Sale') {
      nextSales -= item.amount

      if (item.isCredit && customerKey) {
        nextDues -= Number(item.appliedAmount || 0)

        nextCustomers = nextCustomers.map((customer) =>
          customer.name.toLowerCase() === customerKey
            ? {
                ...customer,
                balance:
                  customer.balance -
                  Number(item.appliedAmount || 0),
              }
            : customer
        )
      }
    } else if (item.type === 'Expense') {
      nextExpenses -= item.amount
    }

    if (item.type === 'Sale') {
      nextSales += amount

      if (item.isCredit && customerKey) {
        nextAppliedAmount = amount
        nextDues += amount

        nextCustomers = nextCustomers.map((customer) =>
          customer.name.toLowerCase() === customerKey
            ? {
                ...customer,
                balance: customer.balance + amount,
              }
            : customer
        )
      }
    } else if (item.type === 'Expense') {
      nextExpenses += amount
    }

    setSales(nextSales)
    setExpenses(nextExpenses)
    setDues(nextDues)
    setCustomers(nextCustomers)

    setTransactions((previous) =>
      previous.map((transaction) =>
        transaction.id === item.id
          ? {
              ...transaction,
              name: updatedName.trim(),
              amount,
              appliedAmount: nextAppliedAmount,
            }
          : transaction
      )
    )

    setMessage(
      'Transaction and related dashboard balances updated successfully!'
    )
  }

  // --------------------------------------------------
  // 11. DASHBOARD AND REPORTS CALCULATIONS
  // --------------------------------------------------

  const today = getLocalDateKey()

  const todayTransactions = transactions.filter((transaction) => {
    return transaction.transactionDate === today
  })

  const todaySales = todayTransactions
    .filter((transaction) => transaction.type === 'Sale')
    .reduce(
      (total, transaction) =>
        total + (Number(transaction.amount) || 0),
      0
    )

  const todayExpenses = todayTransactions
    .filter((transaction) => transaction.type === 'Expense')
    .reduce(
      (total, transaction) =>
        total + (Number(transaction.amount) || 0),
      0
    )

  // Dashboard: today's net difference
  const profit = todaySales - todayExpenses

  // Reports: date range calculation
  const todayDate = new Date()
  todayDate.setHours(0, 0, 0, 0)

  const dayOfWeek = todayDate.getDay()
  const daysSinceMonday = (dayOfWeek + 6) % 7

  const weekStart = new Date(todayDate)
  weekStart.setDate(todayDate.getDate() - daysSinceMonday)

  const monthStart = new Date(
    todayDate.getFullYear(),
    todayDate.getMonth(),
    1
  )

  const weekStartKey = getLocalDateKey(weekStart)
  const monthStartKey = getLocalDateKey(monthStart)

  const reportTransactions = transactions.filter((transaction) => {
    const transactionDate = transaction.transactionDate

    if (!transactionDate) return false

    if (reportPeriod === 'Today') {
      return transactionDate === today
    }

    if (reportPeriod === 'This Week') {
      return (
        transactionDate >= weekStartKey &&
        transactionDate <= today
      )
    }

    if (reportPeriod === 'This Month') {
      return (
        transactionDate >= monthStartKey &&
        transactionDate <= today
      )
    }

    return true
  })

  const reportSales =
    reportPeriod === 'All Time'
      ? sales
      : reportTransactions
          .filter((transaction) => transaction.type === 'Sale')
          .reduce(
            (total, transaction) =>
              total + (Number(transaction.amount) || 0),
            0
          )

  const reportExpenses =
    reportPeriod === 'All Time'
      ? expenses
      : reportTransactions
          .filter((transaction) => transaction.type === 'Expense')
          .reduce(
            (total, transaction) =>
              total + (Number(transaction.amount) || 0),
            0
          )

  const reportProfit = reportSales - reportExpenses

  // Overall net difference for existing totals
  // Reports comparison bars
  const maxMetric = Math.max(reportSales, reportExpenses, dues, 1)

  const salesWidth = `${(reportSales / maxMetric) * 100}%`
  const expensesWidth = `${(reportExpenses / maxMetric) * 100}%`
  const duesWidth = `${(dues / maxMetric) * 100}%`

  // --------------------------------------------------
  // 12. REUSABLE PAGE NAVIGATION
  // --------------------------------------------------

  const pages = [
  { name: 'Dashboard', icon: '⌂' },
  { name: 'Transactions', icon: '▤' },
  { name: 'Customers', icon: '♙' },
  { name: 'Reports', icon: '▥' },
  { name: 'Settings', icon: '⚙' },
  { name: 'Info', icon: 'ⓘ' },
  { name: 'Profile', icon: '👤' },
]

  function openPage(page) {
    setActivePage(page)
    setMessage('')
  }

  // --------------------------------------------------
  // 13. DISPLAY APP
  // --------------------------------------------------

  return (
    <div className={`app ${activePage === 'Profile' ? 'profile-active' : ''}`}>

      {/* SIDEBAR */}

      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="sidebar-mic">🎙️</span>
          <strong>VoiceKhata AI</strong>
          <small>{dt('brandTagline')}</small>
        </div>

        <nav className="sidebar-nav">
          {pages.map((page) => (
            <button
              key={page.name}
              type="button"
              className={`nav-link ${
                activePage === page.name ? 'active' : ''
              }`}
              onClick={() => openPage(page.name)}
            >
              <span>{page.icon}</span>
              {dt(page.name.toLowerCase())}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="shop-illustration">
            <img src="/voicekhata-hero.png" alt="VoiceKhata AI shop and assistant illustration" />
          </div>
          <div>
            <strong>{dt('sidebarMessage')}</strong>
            <small>{dt('sidebarSteps')}</small>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <div className="app-main">

        <main className="dashboard-content">

          {/* PROFILE PAGE: the first page after login or account creation */}
          {activePage === 'Profile' && (
            <section className="profile-page">
              <div className="profile-welcome-block">
                <div className="profile-welcome-copy">
                  <span className="profile-wave">👋</span>
                  <div>
                    <p className="date-label">VOICEKHATA AI</p>
                    <h2>{dt('welcome')}</h2>
                    <p>{dt('profileSubtitle')}</p>
                  </div>
                </div>
                <img className="profile-hero-art" src="/voicekhata-hero.png" alt="VoiceKhata AI assistant and shop" />
              </div>

              <div className="profile-card">
                <div className="profile-card-avatar">👤</div>
                <h2>{dt('profileTitle')}</h2>
                <p className="profile-card-description">{dt('profileSubtitle')}</p>

                <div className="profile-account-detail">
                  <span className="profile-account-icon">✉</span>
                  <div>
                    <small>{dt('accountEmail')}</small>
                    <strong>{user.email || '—'}</strong>
                  </div>
                </div>

                <button type="button" className="profile-signout-button" onClick={async () => {
                  try { await signOut(auth) }
                  catch (error) {
                    setMessage('Could not sign out. Please try again.')
                    console.error('Sign out failed:', error)
                  }
                }}>
                  {dt('signOut')}
                </button>
              </div>
            </section>
          )}

          {/* DASHBOARD PAGE */}

          {activePage === 'Dashboard' && (
            <>
              <section className="dashboard-heading dashboard-hero">
                <div className="dashboard-hero-copy">
                  <p className="date-label">{dt('overview')}</p>
                  <h2>{dt('welcome')}</h2>
                  <p>{dt('dashboardDescription')}</p>
                  <button type="button" className="dashboard-hero-action" onClick={handleVoiceInput} disabled={!languageLoaded}>
                    🎙️ {dt('speak')}
                  </button>
                </div>
                <img className="dashboard-hero-art" src="/voicekhata-hero.png" alt="Friendly VoiceKhata AI robot with a local shop and business growth graphics" />
              </section>

              <section className="summary">
                <div className="summary-grid">

                  <div className="summary-card sales-card">
                    <div className="metric-icon">₹</div>
                    <div>
                      <span>{dt('todaySales')}</span>
                      <h3>₹ {todaySales.toLocaleString('en-IN')}</h3>
                      <p>{dt('salesReceived')}</p>
                    </div>
                  </div>

                  <div className="summary-card expense-card">
                    <div className="metric-icon">↗</div>
                    <div>
                      <span>{dt('todayExpenses')}</span>
                    <h3>₹ {todayExpenses.toLocaleString('en-IN')}</h3>
                      <p>{dt('moneySpent')}</p>
                    </div>
                  </div>

                  <div className="summary-card profit-card">
                    <div className="metric-icon">📈</div>
                    <div>
                      <span>{dt('netDifference')}</span>
                      <h3>₹ {profit.toLocaleString('en-IN')}</h3>
                      <p>{dt('salesMinusExpenses')}</p>
                    </div>
                  </div>

                  <div className="summary-card dues-card">
                    <div className="metric-icon">◷</div>
                    <div>
                      <span>{dt('customerDues')}</span>
                      <h3>₹ {dues.toLocaleString('en-IN')}</h3>
                      <p>{dt('pendingPayments')}</p>
                    </div>
                  </div>

                </div>
              </section>

              <section className="dashboard-main-grid">

                {/* VOICE INPUT */}

                <div className="voice-card">
                  <div className="voice-heading">
                    <div className="voice-heading-icon">🎙️</div>
                    <div className="voice-heading-copy">
                      <h2>{dt('talkToVoiceKhata')}</h2>
                      <p>{dt('voiceDescription')}</p>
                    </div>
                    <span className="voice-example">
                      English • मराठी • हिंदी
                    </span>
                  </div>

                  <div className="voice-body">
                    <button
                      className={`mic-button ${
                        listening ? 'is-listening' : ''
                      }`}
                      onClick={handleVoiceInput}
                       disabled={!languageLoaded}
                      aria-label={
                        listening ? dt('stop') : dt('speak')
                         }
                      >
                  
                    
                      <span className="mic-button-icon">
                        {listening ? '⏹' : '🎤'}
                      </span>
                      <span>{listening ? dt('stop') : dt('speak')}</span>
                    </button>

                    <strong className="voice-prompt">
                      {listening
                        ? dt('listening')
                        : dt('tapMic')}
                    </strong>

                    <small className="language-status">
                   {languageLoaded
                   ? `${dt('selectedLanguage')}: ${languageLabels[preferredLanguage]}`
                   : dt('loadingLanguage')}
                   </small>

                    {listening && (
                      <div className="voice-wave" aria-label={dt("recording")}>
                        {Array.from({ length: 23 }).map((_, index) => (
                          <i
                            key={index}
                            style={{
                              height: `${8 + ((index * 13) % 25)}px`,
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {message && (
                    <p className="app-message" role="status">
                      {localizeMessage(message)}
                    </p>
                  )}

                  {transcript && (
                    <div className="recognized-panel">
                      <strong>{dt('recognizedWords')}</strong>
                      <p>{transcript}</p>
                    </div>
                  )}

                  {draft && (
                    <div className="confirmation-panel">
                      <h3>{dt('confirmTransaction')}</h3>

                      <p>
                        <strong>{dt('type')}:</strong> {draft.type}
                      </p>

                      <p>
                        <strong>{dt('amount')}:</strong> ₹
                        {draft.amount.toLocaleString('en-IN')}
                      </p>

                      {draft.type === 'Sale' && (
                        <p>
                          <strong>{dt('saleType')}:</strong>{' '}
                          {draft.isCredit ? dt('creditSale') : dt('normalSale')}
                        </p>
                      )}

                      {(draft.type === 'Payment' ||
                        (draft.type === 'Sale' && draft.isCredit)) && (
                        <div className="customer-input-wrap">
                          <label htmlFor="customerName">
                            {dt('customerName')}
                          </label>
                          <input
                            id="customerName"
                            type="text"
                            value={draft.customerName || ''}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                customerName: e.target.value,
                              })
                            }
                            placeholder={dt("enterCustomerName")}
                          />
                        </div>
                      )}

                      <p>
                        <strong>{dt('details')}</strong> {draft.description}
                      </p>

                      <div className="confirmation-actions">
                        <button
                          className="confirm-button"
                          onClick={confirmTransaction}
                        >
                          {'✓ '}{dt('confirm')}
                        </button>

                        <button
                          className="cancel-button"
                          onClick={cancelTransaction}
                        >
                          {'✕ '}{dt('cancel')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* QUICK ACTIONS */}

                <div className="quick-actions">
                  <h2>{dt('quickActions')}</h2>

                  <button
                    className="quick-action action-blue"
                    onClick={() => openPage('Transactions')}
                  >
                    <span>▤</span>
                    <div>
                      <strong>{dt('transactions')}</strong>
                      <small>{dt('viewAllRecords')}</small>
                    </div>
                    <b>›</b>
                  </button>

                  <button
                    className="quick-action action-green"
                    onClick={() => openPage('Customers')}
                  >
                    <span>♙</span>
                    <div>
                      <strong>{dt('customers')}</strong>
                      <small>{dt('manageCustomerDues')}</small>
                    </div>
                    <b>›</b>
                  </button>

                  <button
                    className="quick-action action-purple"
                    onClick={() => openPage('Reports')}
                  >
                    <span>▥</span>
                    <div>
                      <strong>{dt('reports')}</strong>
                      <small>{dt('viewBusinessSummary')}</small>
                    </div>
                    <b>›</b>
                  </button>
                </div>
              </section>
            </>
          )}

          {/* TRANSACTIONS PAGE */}

          {activePage === 'Transactions' && (
            <>
              <section className="dashboard-heading">
                <div>
                  <p className="date-label">{dt('businessRecords').toUpperCase()}</p>
                  <h2>{dt('allTransactions')}</h2>
                  <p>{dt('transactionDescription')}</p>
                </div>
                <span className="shop-label">
                  {transactions.length} {dt('records')}
                </span>
              </section>

              {message && (
                <p className="app-message" role="status">{localizeMessage(message)}</p>
              )}

              <section className="transactions">
                <div className="section-title-row">
                  <h2>
                    <span className="section-title-icon">▤</span>
                    {dt('recentTransactions')}
                  </h2>
                  <span className="summary-live-label">
                    {transactions.length} {dt('records')}
                  </span>
                </div>

                {transactions.length === 0 ? (
                  <div className="empty-state">
                    {dt('noTransactions')}
                  </div>
                ) : (
                  <div className="transaction-table-wrap">
                    <div className="transaction-table-head">
                      <span>{dt('select')}</span>
                      <span>{dt('description')}</span>
                      <span>{dt('type')}</span>
                      <span>{dt('amount')}</span>
                      <span>{dt('action')}</span>
                    </div>

                    {transactions.map((item, index) => (
                      <div className="transaction-table-row" key={item.id}>
                        <input
                          type="checkbox"
                          checked={selectedTransactions.includes(item.id)}
                          onChange={() => {
                            setSelectedTransactions((previous) =>
                              previous.includes(item.id)
                                ? previous.filter((id) => id !== item.id)
                                : [...previous, item.id]
                            )
                          }}
                          aria-label={`Select ${item.name}`}
                        />

                        <div className="transaction-description">
                          <strong title={item.name}>{item.name}</strong>
                          <small>
                            {item.customerName
                              ? `${dt('customerPrefix')} ${item.customerName}`
                              : dt('businessTransaction')}
                          </small>
                        </div>

                        <span
                          className={`type-pill ${
                            item.type === 'Expense'
                              ? 'type-expense'
                              : item.type === 'Payment'
                                ? 'type-payment'
                                : ''
                          }`}
                        >
                          {item.type === 'Sale' ? dt('sale') : item.type === 'Expense' ? dt('expense') : item.type === 'Payment' ? dt('payment') : item.type}
                        </span>

                        <strong className="table-amount">
                          ₹ {Number(item.amount || 0).toLocaleString('en-IN')}
                        </strong>

                        <button
                          className="edit-button"
                          onClick={() => editTransaction(index)}
                        >
                          {dt('edit')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {transactions.length > 0 && (
                  <div className="panel-footer">
                    <span>
                      {selectedTransactions.length} {dt('selectedTransactions')}
                    </span>

                    <button
                      className="delete-button"
                      onClick={deleteSelectedTransactions}
                      disabled={selectedTransactions.length === 0}
                    >
                      Delete Selected
                    </button>
                  </div>
                )}
              </section>
            </>
          )}

          {/* CUSTOMERS PAGE */}

          {activePage === 'Customers' && (
            <>
              <section className="dashboard-heading">
                <div>
                  <p className="date-label">{dt('customerManagement').toUpperCase()}</p>
                  <h2>{dt('customersAndDues')}</h2>
                  <p>{dt('customerDescription')}</p>
                </div>
                <span className="shop-label">
                  {customers.length} {dt('customers')}
                </span>
              </section>

              {message && (
                <p className="app-message" role="status">{localizeMessage(message)}</p>
              )}

              <section className="transactions">
                <div className="section-title-row">
                  <h2>{dt('addCustomer')}</h2>
                </div>

                <div className="customer-input-wrap">
                  <label htmlFor="newCustomerName">{dt('customerNameLabel')}</label>
                  <input
                    id="newCustomerName"
                    type="text"
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    placeholder={dt('exampleKrishna')}
                  />

                  <label htmlFor="newCustomerBalance">
                    {dt('openingBalance')}
                  </label>
                  <input
                    id="newCustomerBalance"
                    type="number"
                    min="0"
                    step="1"
                    value={newCustomerBalance}
                    onChange={(e) => setNewCustomerBalance(e.target.value)}
                    placeholder={dt('enterAmountZero')}
                  />

                  {unassignedDues > 0 && Number(newCustomerBalance || 0) > 0 && (
                    <label className="assign-dues-option">
                      <input
                        type="checkbox"
                        checked={assignFromUnassigned}
                        onChange={(e) => setAssignFromUnassigned(e.target.checked)}
                      />
                      {dt('assignDues')}
                      ({dt('available')}: ₹{unassignedDues.toLocaleString('en-IN')})
                    </label>
                  )}

                  <button className="confirm-button" onClick={addCustomer}>
                    + {dt('addCustomer')}
                  </button>
                </div>
              </section>

              <section className="transactions">
                <div className="section-title-row">
                  <h2>
                    <span className="section-title-icon">♙</span>
                    {dt('customerWiseDues')}
                  </h2>
                  <span className="summary-live-label">
                    {customers.length} {dt('customers')}
                  </span>
                </div>

                {customers.length === 0 && (
                  <div className="empty-state">
                    {dt('noCreditSales')}
                  </div>
                )}

                {customers.map((customer, index) => (
                  <div className="customer-row" key={customer.name + index}>
                    <input
                      type="checkbox"
                      checked={selectedCustomers.includes(customer.name)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedCustomers((previous) =>
                            previous.includes(customer.name)
                              ? previous
                              : [...previous, customer.name]
                          )
                        } else {
                          setSelectedCustomers((previous) =>
                            previous.filter(
                              (name) => name !== customer.name
                            )
                          )
                        }
                      }}
                      aria-label={`Select ${customer.name}`}
                    />

                    <div className="customer-avatar">
                      {customer.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="customer-name">
                      <strong>{customer.name}</strong>
                      <small>{dt('outstandingBalance')}</small>
                    </div>

                    <strong className="customer-balance">
                      ₹ {Number(customer.balance || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                ))}

                {unassignedDues > 0 && (
                  <div className="customer-row unassigned-row">
                    <div className="customer-avatar">?</div>
                    <div className="customer-name">
                      <strong>{dt('previousDues')}</strong>
                      <small>{dt('customerNotAssigned')}</small>
                    </div>
                    <strong className="customer-balance">
                      ₹ {unassignedDues.toLocaleString('en-IN')}
                    </strong>
                  </div>
                )}

                <div className="total-dues-box">
                  <span>{dt('totalOutstanding')}</span>
                  <strong>
                    ₹ {dues.toLocaleString('en-IN')}
                  </strong>
                </div>

                {customers.length > 0 && (
                  <div className="panel-footer">
                    <span>
                      {selectedCustomers.length} {dt('selectedCustomers')}
                    </span>

                    <button
                      className="delete-button"
                      onClick={deleteSelectedCustomers}
                      disabled={selectedCustomers.length === 0}
                    >
                      Delete Selected
                    </button>
                  </div>
                )}
              </section>
            </>
          )}

          {/* REPORTS PAGE */}

          {activePage === 'Reports' && (
            <>
              <section className="dashboard-heading">
                <div>
                  <p className="date-label">{dt('businessAnalytics').toUpperCase()}</p>
                  <h2>{dt('businessReports')}</h2>
                  <p>{dt('reportsDescription')}</p>

  <div style={{ marginTop: '16px' }}>
    <label
      htmlFor="reportPeriod"
      style={{
        display: 'block',
        marginBottom: '8px',
        fontWeight: 600,
        color: '#334155',
      }}
    >
      Report Period
    </label>

    <select
      id="reportPeriod"
      value={reportPeriod}
      onChange={(e) => setReportPeriod(e.target.value)}
      style={{
        padding: '10px 14px',
        border: '1px solid #cbd5e1',
        borderRadius: '8px',
        background: '#fff',
        color: '#334155',
        fontSize: '14px',
        cursor: 'pointer',
      }}
    >
      <option value="Today">{dt('today')}</option>
      <option value="This Week">{dt('thisWeek')}</option>
      <option value="This Month">{dt('thisMonth')}</option>
      <option value="All Time">{dt('allTime')}</option>
    </select>
  </div>

                </div>
              </section>

              <section className="summary">
                <div className="summary-grid">
                  <div className="summary-card sales-card">
                    <div className="metric-icon">₹</div>
                    <div>
                      <span>{dt('totalSales')}</span>
                      <h3>₹ {reportSales.toLocaleString('en-IN')}</h3>
                    </div>
                  </div>

                  <div className="summary-card expense-card">
                    <div className="metric-icon">↗</div>
                    <div>
                      <span>{dt('totalExpenses')}</span>
                      <h3>₹ {reportExpenses.toLocaleString('en-IN')}</h3>
                    </div>
                  </div>

                  <div className="summary-card profit-card">
                    <div className="metric-icon">📈</div>
                    <div>
                      <span>{dt('netDifference')}</span>
                      <h3>₹ {reportProfit.toLocaleString('en-IN')}</h3>
                    </div>
                  </div>

                  <div className="summary-card dues-card">
                    <div className="metric-icon">◷</div>
                    <div>
                      <span>{dt('customerDues')}</span>
                      <h3>₹ {dues.toLocaleString('en-IN')}</h3>
                    </div>
                  </div>
                </div>
              </section>

              <section className="transactions business-summary">
                <div className="section-title-row">
                  <h2>{dt('businessSummary')}</h2>
                  <span className="summary-live-label">{dt('currentTotals')}</span>
                </div>

                <div className="summary-bars">
                  <div>
                    <div className="summary-bar-label">
                      <span>{dt('sales')}</span>
                      <strong>₹ {reportSales.toLocaleString('en-IN')}</strong>
                    </div>
                    <div className="summary-bar-track">
                      <span
                        className="sales-bar"
                        style={{ width: salesWidth }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="summary-bar-label">
                      <span>{dt('expenses')}</span>
                      <strong>₹ {reportExpenses.toLocaleString('en-IN')}</strong>
                    </div>
                    <div className="summary-bar-track">
                      <span
                        className="expenses-bar"
                        style={{ width: expensesWidth }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="summary-bar-label">
                      <span>{dt('customerDues')}</span>
                      <strong>₹ {dues.toLocaleString('en-IN')}</strong>
                    </div>
                    <div className="summary-bar-track">
                      <span
                        className="dues-bar"
                        style={{ width: duesWidth }}
                      />
                    </div>
                  </div>
                </div>

                <p className="summary-note">
                  {dt('reportNote')}
                </p>
              </section>
            </>
          )}

          {/* SETTINGS PAGE */}

          {activePage === 'Settings' && (
            <>
              <section className="dashboard-heading">
                <div>
                  <p className="date-label">{dt('applicationPreferences').toUpperCase()}</p>
                  <h2>{dt('settingsTitle')}</h2>
                  <p>{dt('settingsDescription')}</p>
                </div>
              </section>

              {message && <p className="app-message" role="status">{localizeMessage(message)}</p>}

              <section className="transactions">
                <div className="section-title-row"><h2>{dt('appSettings')}</h2></div>
                <div className="language-setting-row">
                  <div className="customer-avatar">🌐</div>
                  <div className="customer-name">
                    <strong>{dt('languageSetting')}</strong>
                    <small>{dt('languageHelp')}</small>
                  </div>
                  <select aria-label={dt('languageSetting')} value={preferredLanguage}
                    onChange={(e) => changePreferredLanguage(e.target.value)}>
                    <option value="en">English</option>
                    <option value="mr">मराठी</option>
                    <option value="hi">हिंदी</option>
                  </select>
                </div>
                <div className="customer-row">
                  <div className="customer-avatar">🎙️</div>
                  <div className="customer-name">
                    <strong>{dt('voiceRecognition')}</strong>
                    <small>{dt('poweredSarvam')}</small>
                  </div>
                </div>
                <div className="customer-row">
                  <div className="customer-avatar">💾</div>
                  <div className="customer-name">
                    <strong>{dt('dataStorage')}</strong>
                    <small>{dt('storageDescription')}</small>
                  </div>
                </div>
              </section>
            </>
          )}
          {/* INFO PAGE */}
            {activePage === 'Info' && (
           <InfoPage language={preferredLanguage} />
            )}

        </main>
      </div>
    </div>
  )
}
function InfoPage({ language }) {
  const content = {
    en: {
      title: 'Information Centre',
      subtitle: 'Learn how to use VoiceKhata AI',
      sections: [
        {
          icon: '⌂',
          title: 'Dashboard',
          what: 'Your business overview in one place.',
          how: "Check today's sales, expenses, net difference and customer dues.",
          benefit: 'Understand your shop’s financial position quickly.',
        },
        {
          icon: '🎙️',
          title: 'Talk to VoiceKhata',
          what: 'Record transactions using your voice.',
          how: 'Tap Speak, say your sale, expense, credit sale or payment in English, Marathi or Hindi. Check the details and confirm.',
          benefit: 'Record business transactions without typing.',
        },
        {
          icon: '▤',
          title: 'Transactions',
          what: 'View your saved business records.',
          how: 'See transaction descriptions, types and amounts. Edit a record or select records to delete.',
          benefit: 'Keep your business transactions organised.',
        },
        {
          icon: '♙',
          title: 'Customers',
          what: 'Manage your customer accounts.',
          how: 'Add customers, enter opening balances and view customer-wise outstanding dues.',
          benefit: 'Know how much each customer still needs to pay.',
        },
        {
          icon: '▥',
          title: 'Reports',
          what: 'See your current business totals.',
          how: 'View sales, expenses, net difference and customer dues with comparison bars.',
          benefit: 'Get a quick picture of your recorded business totals.',
        },
        
        {
          icon: '⚙',
          title: 'Settings',
          what: 'View application information.',
          how: 'Check supported languages, Sarvam AI voice recognition and Firebase data storage.',
          benefit: 'Understand the services used by VoiceKhata AI.',
        },
      ],
      labels: {
        what: 'What it does',
        how: 'How to use',
        benefit: 'How it helps',
        note: 'Note',
      },
    },

    mr: {
      title: 'माहिती केंद्र',
      subtitle: 'VoiceKhata AI कसे वापरावे ते जाणून घ्या',
      sections: [
        {
          icon: '⌂',
          title: 'डॅशबोर्ड',
          what: 'तुमच्या व्यवसायाची संपूर्ण माहिती एका ठिकाणी.',
          how: 'आजची विक्री, खर्च, निव्वळ फरक आणि ग्राहकांची बाकी रक्कम पाहा.',
          benefit: 'तुमच्या दुकानाची आर्थिक स्थिती पटकन समजते.',
        },
        {
          icon: '🎙️',
          title: 'VoiceKhata शी बोला',
          what: 'आवाजाद्वारे व्यवहार नोंदवा.',
          how: 'Speak वर टॅप करा आणि मराठी, हिंदी किंवा इंग्रजीमध्ये विक्री, खर्च, उधारी किंवा पेमेंट सांगा. माहिती तपासून Confirm करा.',
          benefit: 'टाइप न करता व्यवहार नोंदवता येतात.',
        },
        {
          icon: '▤',
          title: 'व्यवहार',
          what: 'तुमचे सेव्ह केलेले व्यवहार पाहा.',
          how: 'व्यवहाराचे वर्णन, प्रकार आणि रक्कम पाहा. व्यवहार संपादित करा किंवा निवडून हटवा.',
          benefit: 'व्यवसायाचे व्यवहार व्यवस्थित ठेवता येतात.',
        },
        {
          icon: '♙',
          title: 'ग्राहक',
          what: 'ग्राहकांची खाती सांभाळा.',
          how: 'ग्राहक जोडा, सुरुवातीची बाकी नोंदवा आणि प्रत्येक ग्राहकाची बाकी रक्कम पाहा.',
          benefit: 'कोणत्या ग्राहकाकडून किती पैसे येणे बाकी आहेत हे समजते.',
        },
        {
          icon: '▥',
          title: 'अहवाल',
          what: 'व्यवसायाची सध्याची एकूण माहिती पाहा.',
          how: 'विक्री, खर्च, निव्वळ फरक आणि ग्राहकांची बाकी रक्कम पाहा.',
          benefit: 'व्यवसायाच्या आर्थिक स्थितीचा झटपट आढावा मिळतो.',
        },
        
        {
          icon: '⚙',
          title: 'सेटिंग्ज',
          what: 'ॲपची माहिती पाहा.',
          how: 'समर्थित भाषा, Sarvam AI व्हॉइस ओळख आणि Firebase डेटा स्टोरेजची माहिती पाहा.',
          benefit: 'ॲपमध्ये वापरल्या जाणाऱ्या सेवांची माहिती मिळते.',
        },
      ],
      labels: {
        what: 'काय करते',
        how: 'कसे वापरावे',
        benefit: 'फायदा',
        note: 'टीप',
      },
    },

    hi: {
      title: 'जानकारी केंद्र',
      subtitle: 'जानें VoiceKhata AI का उपयोग कैसे करें',
      sections: [
        {
          icon: '⌂',
          title: 'डैशबोर्ड',
          what: 'आपके व्यवसाय की जानकारी एक ही जगह।',
          how: 'आज की बिक्री, खर्च, शुद्ध अंतर और ग्राहकों की बकाया राशि देखें।',
          benefit: 'दुकान की आर्थिक स्थिति जल्दी समझें।',
        },
        {
          icon: '🎙️',
          title: 'VoiceKhata से बात करें',
          what: 'आवाज़ से लेन-देन दर्ज करें।',
          how: 'Speak पर टैप करें और हिंदी, मराठी या अंग्रेज़ी में बिक्री, खर्च, उधार या भुगतान बोलें। जानकारी जाँचकर Confirm करें।',
          benefit: 'बिना टाइप किए लेन-देन दर्ज करें।',
        },
        {
          icon: '▤',
          title: 'लेन-देन',
          what: 'अपने सेव किए गए रिकॉर्ड देखें।',
          how: 'लेन-देन का विवरण, प्रकार और राशि देखें। रिकॉर्ड Edit करें या चुनकर Delete करें।',
          benefit: 'व्यवसाय के रिकॉर्ड व्यवस्थित रखें।',
        },
        {
          icon: '♙',
          title: 'ग्राहक',
          what: 'अपने ग्राहकों के खाते संभालें।',
          how: 'ग्राहक जोड़ें, शुरुआती बकाया दर्ज करें और हर ग्राहक की बाकी राशि देखें।',
          benefit: 'जानें कि किस ग्राहक से कितने पैसे लेने बाकी हैं।',
        },
        {
          icon: '▥',
          title: 'रिपोर्ट',
          what: 'व्यवसाय का वर्तमान कुल विवरण देखें।',
          how: 'बिक्री, खर्च, शुद्ध अंतर और ग्राहक बकाया देखें।',
          benefit: 'व्यवसाय की स्थिति का जल्दी अंदाज़ा लगाएं।',
        },
       
        {
          icon: '⚙',
          title: 'सेटिंग्स',
          what: 'ऐप की जानकारी देखें।',
          how: 'समर्थित भाषाएँ, Sarvam AI वॉइस पहचान और Firebase डेटा स्टोरेज की जानकारी देखें।',
          benefit: 'VoiceKhata AI में इस्तेमाल होने वाली सेवाओं को समझें।',
        },
      ],
      labels: {
        what: 'क्या करता है',
        how: 'कैसे उपयोग करें',
        benefit: 'फायदा',
        note: 'ध्यान दें',
      },
    },
  }

  const selected = content[language] || content.en

  return (
    <>
      <section className="dashboard-heading info-heading">
        <div>
          <p className="date-label">VOICEKHATA AI GUIDE</p>
          <h2>{selected.title}</h2>
          <p>{selected.subtitle}</p>
        </div>
        <span className="shop-label">ⓘ {language === 'mr' ? 'मदत' : language === 'hi' ? 'सहायता' : 'Help'}</span>
      </section>

      <section className="info-grid">
        {selected.sections.map((section) => (
          <article className="info-card" key={section.title}>
            <div className="info-card-heading">
              <span className="info-card-icon">{section.icon}</span>
              <h3>{section.title}</h3>
            </div>

            <div className="info-card-content">
              <p>
                <strong>{selected.labels.what}:</strong> {section.what}
              </p>

              <p>
                <strong>{selected.labels.how}:</strong> {section.how}
              </p>

              <p>
                <strong>{selected.labels.benefit}:</strong> {section.benefit}
              </p>

              {section.note && (
                <p className="info-note">
                  <strong>{selected.labels.note}:</strong> {section.note}
                </p>
              )}
            </div>
          </article>
        ))}
      </section>
    </>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser)
      setAuthLoading(false)
    })

    return unsubscribe
  }, [])

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#475569' }}>
        Checking your account...
      </div>
    )
  }

  if (!user) return <Auth />

  return <MainApp user={user} />
}

export default App


