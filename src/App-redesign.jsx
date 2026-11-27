
import { useState, useRef, useEffect } from 'react'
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

  const expensePattern =
    /expense|spent|खर्च|खर्चा|खरेदी केली|खरेदी केले|खरेदी केला|खर्च किया|खर्च किए|खर्च हुई|खरीदारी|purchased|bought vegetables|bought goods/

  const salePattern =
    /sale|sales|विक्री|बिक्री|बेचा|बेची|बेचे|विकले|विकला|विकली|विकल्या|माल विकला/

  if (paymentPattern.test(sentence)) {
    type = 'Payment'
  } else if (isCredit && creditSalePattern.test(sentence)) {
    type = 'Sale'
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

// --------------------------------------------------
// 4. LOAD SAVED DATA
// --------------------------------------------------

function getSavedData() {
  const defaults = {
    sales: 5000,
    expenses: 1200,
    dues: 3500,
    transactions: [
      { name: 'Grocery sales', type: 'Sale', amount: 2500 },
      { name: 'Vegetable purchase', type: 'Expense', amount: 800 },
      { name: 'Rahul - Credit payment', type: 'Payment', amount: 500 },
    ],
    customers: [],
    unassignedDues: 3500,
    ledgerMigrationV1: true,
    ledgerMigrationV2: true,
  }

  try {
    const saved = localStorage.getItem('voicekhataData')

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

      // Ensure EVERY transaction has its own unique, permanent ID.
      // Older saved data may contain duplicate IDs. Duplicate IDs cause
      // multiple checkboxes to appear selected together.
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

      // Previous correction for the earlier ₹50 edit.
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

      // One-time correction for the incorrect ₹200 edit.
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

  return {
    ...defaults,
    transactions: defaults.transactions.map((transaction) => ({
      ...transaction,
      id: createTransactionId(),
    })),
  }
}

// --------------------------------------------------
// 5. MAIN APP
// --------------------------------------------------

function App() {
  const [initialData] = useState(() => getSavedData())

  const [listening, setListening] = useState(false)
  const [detectedLanguage, setDetectedLanguage] = useState('')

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

  const [unassignedDues, setUnassignedDues] = useState(
    initialData.unassignedDues
  )

  const [ledgerMigrationV1] = useState(initialData.ledgerMigrationV1)
  const [ledgerMigrationV2] = useState(initialData.ledgerMigrationV2)

  // Save all data in the browser.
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

      localStorage.setItem('voicekhataData', JSON.stringify(data))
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

          const response = await fetch(
            'http://localhost:3001/api/transcribe',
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

          const detectedName =
            languageNames[data.language_code] ||
            data.language_code ||
            'Unknown'

          setDetectedLanguage(
            `${detectedName} (${data.language_code || 'unknown'})`
          )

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

    setMessage('Transaction confirmed and saved!')
    setDraft(null)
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
    setSelectedTransactions((previous) =>
      previous.filter((id) =>
        remainingTransactions.some((item) => item.id === id)
      )
    )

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

    // Prevent deleting a credit sale while leaving related customer
    // transactions behind. This avoids incorrect customer balances.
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
      `Are you sure you want to permanently delete ${selectedItems.length} selected transaction(s)? Dashboard balances will be adjusted where accounting details are available.`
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
      // Older demo records do not have accounting metadata.
      // Remove them from history without guessing their balance effects.
      if (!item.accountingTracked) {
        hasOlderRecords = true
        return
      }

      if (item.type === 'Sale') {
        nextSales = Math.max(0, nextSales - Number(item.amount || 0))

        if (item.isCredit && item.customerName) {
          const applied = Number(
            item.appliedAmount ?? item.amount ?? 0
          )

          nextDues = Math.max(0, nextDues - applied)

          nextCustomers = nextCustomers.map((customer) =>
            customer.name.toLowerCase() ===
            item.customerName.toLowerCase()
              ? {
                  ...customer,
                  balance: Math.max(0, customer.balance - applied),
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
    setDues(nextDues)
    setCustomers(nextCustomers)
    setUnassignedDues(nextUnassignedDues)

    setTransactions((previous) =>
      previous.filter((item) => !selectedSet.has(item.id))
    )

    setSelectedTransactions([])

    setMessage(
      hasOlderRecords
        ? 'Selected transactions deleted. Older records were removed from history only; their balances were not changed because their accounting details were unavailable.'
        : 'Selected transactions deleted and related balances updated.'
    )
  }

  // --------------------------------------------------
  // 10. EDIT TRANSACTION AND UPDATE BALANCES
  // --------------------------------------------------

  function editTransaction(index) {
    const item = transactions[index]

    if (!item.accountingTracked) {
      setMessage(
        'This is an older transaction without accounting details. Its balances cannot be safely recalculated. New transactions support balance-aware editing.'
      )
      return
    }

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

    // Payment editing: apply only the difference.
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
          previous.map((transaction, transactionIndex) =>
            transactionIndex === index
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
          previous.map((transaction, transactionIndex) =>
            transactionIndex === index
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

    // Sale and expense editing.
    let nextSales = sales
    let nextExpenses = expenses
    let nextDues = dues

    let nextCustomers = customers.map((customer) => ({
      ...customer,
    }))

    let nextAppliedAmount = 0

    const customerKey = (item.customerName || '').toLowerCase()

    // Reverse original sale or expense.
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

    // Apply corrected sale or expense.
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
      previous.map((transaction, transactionIndex) =>
        transactionIndex === index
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
  // 11. DISPLAY THE APP — layout/styling only
  // Existing transaction and voice handlers are unchanged.
  // --------------------------------------------------

  const profit = sales - expenses

  return (
    <div className="app" id="dashboard">
      <aside className="sidebar">
        <a className="sidebar-brand" href="#dashboard" aria-label="VoiceKhata AI home">
          <span className="sidebar-mic">🎙️</span>
          <strong>VoiceKhata AI</strong>
          <small>Speak • Record • Grow</small>
        </a>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <a className="nav-link active" href="#dashboard"><span>⌂</span>Dashboard</a>
          <a className="nav-link" href="#recent-transactions"><span>☷</span>Transactions</a>
          <a className="nav-link" href="#customer-dues"><span>♙</span>Customers</a>
          <a className="nav-link" href="#business-summary"><span>▥</span>Business Summary</a>
          <a className="nav-link" href="#quick-tips"><span>?</span>Help & Tips</a>
        </nav>

        <div className="sidebar-bottom">
          <div className="shop-illustration" aria-hidden="true">🏪</div>
          <strong>Smart Bookkeeping<br />for Smart Business</strong>
          <small>❤️ Made in India 🇮🇳</small>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-welcome">
            <span className="wave-emoji">👋</span>
            <div>
              <h1>Hello, Shopkeeper!</h1>
              <p>Let's manage your business today.</p>
            </div>
          </div>
          <div className="topbar-right">
            <span className="language-pill">◎ &nbsp; Automatic language detection</span>
            <span className="profile-circle" aria-label="Shopkeeper profile">♙</span>
          </div>
        </header>

        <main className="dashboard-content">
          <section className="welcome dashboard-heading">
            <div>
              <p className="date-label">YOUR BUSINESS OVERVIEW</p>
              <h2>Dashboard overview</h2>
              <p>Manage your shop simply by speaking.</p>
            </div>
            <span className="shop-label">My Shop</span>
          </section>

          <section className="summary summary-top" aria-label="Business totals">
            <div className="summary-grid">
              <div className="summary-card sales-card">
                <div className="metric-icon">₹</div>
                <div><span>Total Sales</span><h3>₹{sales.toLocaleString('en-IN')}</h3><p>Recorded sales</p></div>
              </div>
              <div className="summary-card expense-card">
                <div className="metric-icon">↗</div>
                <div><span>Total Expenses</span><h3>₹{expenses.toLocaleString('en-IN')}</h3><p>Recorded expenses</p></div>
              </div>
              <div className="summary-card profit-card">
                <div className="metric-icon">▥</div>
                <div><span>Profit / Difference</span><h3>₹{profit.toLocaleString('en-IN')}</h3><p>Sales minus expenses</p></div>
              </div>
              <div className="summary-card dues-card">
                <div className="metric-icon">♙</div>
                <div><span>Pending Dues</span><h3>₹{dues.toLocaleString('en-IN')}</h3><p>Customer payments pending</p></div>
              </div>
            </div>
          </section>

          <div className="dashboard-main-grid">
            <section className="voice-card" id="voice-entry">
              <div className="voice-heading">
                <div className="voice-heading-icon">🎙️</div>
                <div className="voice-heading-copy">
                  <h2>Voice Transaction Entry</h2>
                  <p>Speak in Marathi, Hindi or English</p>
                </div>
                <span className="voice-example">🎤 Sample: “Rahul ne 500 diye”</span>
              </div>

              <div className="voice-body">
                <button
                  className={`mic-button${listening ? ' is-listening' : ''}`}
                  onClick={handleVoiceInput}
                  aria-pressed={listening}
                >
                  <span className="mic-button-icon">🎙</span>
                  <span>{listening ? 'Stop Listening' : 'Start Speaking'}</span>
                </button>
                <strong className="voice-prompt">{listening ? 'Listening… speak your transaction' : 'Click to start speaking'}</strong>
                <small className="language-status">
                  {detectedLanguage
                    ? `Detected language: ${detectedLanguage}`
                    : 'Automatically detects the spoken language'}
                </small>
                <div className="voice-wave" aria-hidden="true">
                  {Array.from({ length: 37 }, (_, index) => (
                    <i key={index} style={{ height: `${10 + ((index * 17 + 13) % 29)}px` }} />
                  ))}
                </div>
              </div>

              {message && <div className="app-message" role="status">{message}</div>}

              {transcript && (
                <div className="recognized-panel">
                  <strong>Recognized words</strong>
                  <p>{transcript}</p>
                </div>
              )}

              {draft && (
                <div className="confirmation-panel">
                  <h3>Confirm your transaction</h3>
                  <p><strong>Type:</strong> {draft.type}</p>
                  <p><strong>Amount:</strong> ₹{draft.amount.toLocaleString('en-IN')}</p>
                  {draft.type === 'Sale' && (
                    <p><strong>Sale type:</strong> {draft.isCredit ? 'Credit sale' : 'Normal sale'}</p>
                  )}
                  {(draft.type === 'Payment' || (draft.type === 'Sale' && draft.isCredit)) && (
                    <div className="customer-input-wrap">
                      <label htmlFor="customerName">Customer name:</label>
                      <input
                        id="customerName"
                        type="text"
                        value={draft.customerName || ''}
                        onChange={(e) => setDraft({ ...draft, customerName: e.target.value })}
                        placeholder="Enter customer name"
                      />
                    </div>
                  )}
                  <p><strong>Details:</strong> {draft.description}</p>
                  <div className="confirmation-actions">
                    <button className="confirm-button" onClick={confirmTransaction}>Confirm transaction</button>
                    <button className="cancel-button" onClick={cancelTransaction}>Cancel</button>
                  </div>
                </div>
              )}
            </section>

            <aside className="quick-actions" aria-label="Quick actions">
              <h2>Quick Actions</h2>
              <a className="quick-action action-blue" href="#voice-entry"><span>＋</span><div><strong>Add Transaction</strong><small>New voice entry</small></div><b>→</b></a>
              <a className="quick-action action-green" href="#business-summary"><span>▥</span><div><strong>View Summary</strong><small>Business totals</small></div><b>→</b></a>
              <a className="quick-action action-orange" href="#customer-dues"><span>♙</span><div><strong>Customer Dues</strong><small>Pending balances</small></div><b>→</b></a>
              <a className="quick-action action-purple" href="#recent-transactions"><span>☷</span><div><strong>Transactions</strong><small>View transaction history</small></div><b>→</b></a>
            </aside>
          </div>

          <div className="records-grid">
            <section className="transactions recent-panel" id="recent-transactions">
              <div className="section-title-row">
                <h2><span className="section-title-icon">◷</span>Recent Transactions</h2>
                <span className="section-subtitle">{transactions.length} records</span>
              </div>

              {transactions.length === 0 ? (
                <p className="empty-state">No transactions recorded yet.</p>
              ) : (
                <div className="transaction-table-wrap">
                  <div className="transaction-table-head"><span>Select</span><span>Name / Description</span><span>Type</span><span>Amount</span><span>Action</span></div>
                  {transactions.map((item, index) => (
                    <div className="transaction-table-row" key={item.id}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${item.name}`}
                        checked={selectedTransactions.includes(item.id)}
                        onChange={(e) => {
                          const isChecked = e.target.checked
                          setSelectedTransactions((previous) => {
                            if (isChecked) {
                              return previous.includes(item.id) ? previous : [...previous, item.id]
                            }
                            return previous.filter((id) => id !== item.id)
                          })
                        }}
                      />
                      <div className="transaction-description"><strong>{item.name}</strong><small>{item.type}</small></div>
                      <span className={`type-pill type-${String(item.type).toLowerCase()}`}>{item.type}</span>
                      <strong className="table-amount">₹{Number(item.amount || 0).toLocaleString('en-IN')}</strong>
                      <button className="edit-button" onClick={() => editTransaction(index)}>Edit</button>
                    </div>
                  ))}
                </div>
              )}

              {transactions.length > 0 && (
                <div className="panel-footer">
                  <span>{selectedTransactions.length} selected</span>
                  <button
                    className="delete-button"
                    onClick={deleteSelectedTransactions}
                    disabled={selectedTransactions.length === 0}
                  >
                    Delete Selected ({selectedTransactions.length})
                  </button>
                </div>
              )}
            </section>

            <section className="transactions customer-panel" id="customer-dues">
              <div className="section-title-row">
                <h2><span className="section-title-icon">♙</span>Customer Dues</h2>
                <span className="section-subtitle">{customers.length} customers</span>
              </div>

              {customers.length === 0 && <p className="empty-state">No customer credit sales recorded yet.</p>}

              {customers.map((customer, index) => (
                <div className="customer-row" key={customer.name + index}>
                  <input
                    type="checkbox"
                    aria-label={`Select ${customer.name}`}
                    checked={selectedCustomers.includes(customer.name)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedCustomers((previous) => previous.includes(customer.name) ? previous : [...previous, customer.name])
                      } else {
                        setSelectedCustomers((previous) => previous.filter((name) => name !== customer.name))
                      }
                    }}
                  />
                  <span className="customer-avatar">{customer.name.slice(0, 1).toUpperCase()}</span>
                  <div className="customer-name"><strong>{customer.name}</strong><small>Outstanding balance</small></div>
                  <strong className="customer-balance">₹{customer.balance.toLocaleString('en-IN')}</strong>
                </div>
              ))}

              {unassignedDues > 0 && (
                <div className="customer-row unassigned-row">
                  <span className="customer-avatar">?</span>
                  <div className="customer-name"><strong>Previously recorded dues</strong><small>Customer not assigned</small></div>
                  <strong className="customer-balance">₹{unassignedDues.toLocaleString('en-IN')}</strong>
                </div>
              )}

              {customers.length > 0 && (
                <div className="panel-footer">
                  <span>{selectedCustomers.length} selected</span>
                  <button
                    className="delete-button"
                    onClick={deleteSelectedCustomers}
                    disabled={selectedCustomers.length === 0}
                  >
                    Delete Selected ({selectedCustomers.length})
                  </button>
                </div>
              )}
              <div className="total-dues-box">
                <span>Total Pending</span>
                <strong>₹{dues.toLocaleString('en-IN')}</strong>
              </div>
            </section>
          </div>

          <div className="bottom-grid">
            <section className="transactions business-summary" id="business-summary">
              <div className="section-title-row">
                <h2><span className="section-title-icon">▥</span>Business Summary</h2>
                <span className="summary-live-label">Live totals</span>
              </div>
              <div className="summary-bars">
                <div className="summary-bar-item">
                  <div className="summary-bar-label"><span>Sales</span><strong>₹{sales.toLocaleString('en-IN')}</strong></div>
                  <div className="summary-bar-track"><span className="sales-bar" style={{ width: `${sales + expenses > 0 ? (sales / (sales + expenses)) * 100 : 0}%` }} /></div>
                </div>
                <div className="summary-bar-item">
                  <div className="summary-bar-label"><span>Expenses</span><strong>₹{expenses.toLocaleString('en-IN')}</strong></div>
                  <div className="summary-bar-track"><span className="expenses-bar" style={{ width: `${sales + expenses > 0 ? (expenses / (sales + expenses)) * 100 : 0}%` }} /></div>
                </div>
                <div className="summary-bar-item">
                  <div className="summary-bar-label"><span>Pending dues</span><strong>₹{dues.toLocaleString('en-IN')}</strong></div>
                  <div className="summary-bar-track"><span className="dues-bar" style={{ width: `${Math.max(sales, expenses, dues, 1) > 0 ? (dues / Math.max(sales, expenses, dues, 1)) * 100 : 0}%` }} /></div>
                </div>
              </div>
              <p className="summary-note">These figures are calculated from your currently saved dashboard totals.</p>
            </section>

            <section className="transactions quick-tips" id="quick-tips">
              <div className="section-title-row"><h2>💡 Quick Tips</h2></div>
              <ul>
                <li>Use voice for faster transaction entry.</li>
                <li>Check the recognized words before confirming.</li>
                <li>Keep customer dues updated after payments.</li>
                <li>Review your business totals regularly.</li>
              </ul>
              <div className="tips-shopkeeper" aria-hidden="true">🧑‍🌾</div>
            </section>
          </div>
        </main>
      </div>
    </div>
  )
}

export default App
