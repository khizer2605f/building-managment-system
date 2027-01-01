// =====================================
// FIREBASE CONFIGURATION
// =====================================

const firebaseConfig = {
    apiKey: "AIzaSyA9uNen7__-MixX_ybjHX9IM02luNgrRBE",
    authDomain: "rabia-blessing.firebaseapp.com",
    projectId: "rabia-blessing",
    storageBucket: "rabia-blessing.firebasestorage.app",
    messagingSenderId: "762521157606",
    appId: "1:762521157606:web:c5527697c793df5ae6e027",
    measurementId: "G-LVVQ0V5W2M"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db = firebase.firestore();
const dataRef = db.collection("buildingData").doc("main");


// =====================================
// SYSTEM DATA
// =====================================

let residents = [];
let dues = [];
let payments = [];
let expenses = [];
let salaries = [];

let settings = {
    supervisor: "",
    approvedBy: "",
    openingBalance: 0,
    openingDate: "",
    openingNote: "",
    paperSize: "80"
};

let cloudReady = false;
let unsubscribeCloud = null;
let saveTimer = null;

const firebaseEmail = "admin@rabiablessing.com";


// =====================================
// HELPER FUNCTIONS
// =====================================

function getToday() {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return year + "-" + month + "-" + day;
}

function getCurrentMonth() {
    return getToday().substring(0, 7);
}

function getDateTime() {
    return new Date().toLocaleString("en-PK");
}

function getId() {
    return Date.now().toString() + Math.floor(Math.random() * 1000);
}

function money(amount) {
    return "Rs. " + Number(amount || 0).toLocaleString("en-PK");
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (character) {
        const characters = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return characters[character];
    });
}

function getResident(id) {
    return residents.find(function (resident) {
        return resident.id === id;
    });
}

function getResidentName(id) {
    const resident = getResident(id);

    if (resident) {
        return resident.name + " (Flat " + resident.flat + ")";
    }

    return "Deleted Resident";
}

function totalPaid(dueId) {
    let total = 0;

    payments.forEach(function (payment) {
        if (payment.dueId === dueId) {
            total += Number(payment.amount);
        }
    });

    return total;
}

function dueRemaining(due) {
    return Math.max(0, Number(due.amount) - totalPaid(due.id));
}

function dueStatus(due) {
    const remaining = dueRemaining(due);

    if (remaining <= 0) {
        return "Paid";
    }

    if (totalPaid(due.id) > 0) {
        return "Partial";
    }

    return "Pending";
}

function dateInput(id) {
    const element = document.getElementById(id);

    if (element && !element.value) {
        element.value = getToday();
    }
}

function setSyncStatus(message, status) {
    $("#syncStatus").text(message);

    $(".sync-dot")
        .removeClass("online offline")
        .addClass(status || "");
}

function showError(message) {
    alert(message);
}


// =====================================
// AUTOMATIC MONTHLY DUES
// =====================================

function generateMonthlyDues() {

    const month = getCurrentMonth();
    let created = 0;

    residents.forEach(function (resident) {

        const fee = Number(resident.fee || 0);

        if (fee <= 0) {
            return;
        }

        const alreadyExists = dues.some(function (due) {
            return due.residentId === resident.id && due.month === month;
        });

        if (!alreadyExists) {

            dues.push({
                id: getId(),
                residentId: resident.id,
                month: month,
                amount: fee,
                description: "Monthly Maintenance",
                date: getToday()
            });

            created++;
        }
    });

    if (created > 0) {
        saveData();
    }

    return created;
}


// =====================================
// FIREBASE CLOUD SAVE
// =====================================

function saveData() {

    if (!auth.currentUser || !cloudReady) {
        return;
    }

    setSyncStatus("Saving...", "");

    clearTimeout(saveTimer);

    saveTimer = setTimeout(function () {

        const data = {
            residents: residents,
            dues: dues,
            payments: payments,
            expenses: expenses,
            salaries: salaries,
            settings: settings,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        dataRef.set(data)
            .then(function () {
                setSyncStatus("Cloud Synced", "online");
            })
            .catch(function (error) {
                console.error(error);
                setSyncStatus("Sync Error", "offline");
                alert("Cloud save failed: " + error.message);
            });

    }, 400);
}


// =====================================
// FIREBASE CLOUD LOAD
// =====================================

function listenToCloud() {

    cloudReady = false;

    if (unsubscribeCloud) {
        unsubscribeCloud();
        unsubscribeCloud = null;
    }

    setSyncStatus("Loading Data...", "");

    unsubscribeCloud = dataRef.onSnapshot(function (snapshot) {

        if (snapshot.exists) {

            const data = snapshot.data();

            residents = data.residents || [];
            dues = data.dues || [];
            payments = data.payments || [];
            expenses = data.expenses || [];
            salaries = data.salaries || [];

            settings = Object.assign({
                supervisor: "",
                approvedBy: "",
                openingBalance: 0,
                openingDate: "",
                openingNote: "",
                paperSize: "80"
            }, data.settings || {});

        } else {

            residents = [];
            dues = [];
            payments = [];
            expenses = [];
            salaries = [];

            settings = {
                supervisor: "",
                approvedBy: "",
                openingBalance: 0,
                openingDate: "",
                openingNote: "",
                paperSize: "80"
            };
        }

        cloudReady = true;

        // Automatically create missing dues for this month.
        const created = generateMonthlyDues();

        setSyncStatus("Cloud Synced", "online");

        $("#app").removeClass("d-none");
        $("#loginScreen").addClass("d-none");

        refreshAll();

        if (created > 0) {
            console.log(created + " monthly dues generated.");
        }

    }, function (error) {

        console.error(error);

        cloudReady = false;
        setSyncStatus("Connection Error", "offline");

        alert("Firebase data load failed: " + error.message);
    });
}


// =====================================
// LOGIN
// =====================================

$("#loginForm").on("submit", function (event) {

    event.preventDefault();

    const username = $("#loginUser").val().trim();
    const password = $("#loginPass").val();

    $("#loginError").text("");

    if (username !== "admin") {
        $("#loginError").text("Invalid username or password.");
        return;
    }

    $("#loginButton").prop("disabled", true).text("Signing In...");

    auth.signInWithEmailAndPassword(firebaseEmail, password)

        .then(function () {
            $("#loginPass").val("");
        })

        .catch(function (error) {

            console.error(error);

            if (error.code === "auth/network-request-failed") {
                $("#loginError").text("Network error. Check your internet connection.");
            } else {
                $("#loginError").text("Login failed. Check your username and password.");
            }
        })

        .finally(function () {
            $("#loginButton").prop("disabled", false).text("Sign In");
        });
});


// =====================================
// AUTHENTICATION STATE
// =====================================

auth.onAuthStateChanged(function (user) {

    if (user) {

        $("#loginScreen").addClass("d-none");
        $("#app").removeClass("d-none");
        $("#userEmail").text("admin");

        listenToCloud();

    } else {

        cloudReady = false;

        if (unsubscribeCloud) {
            unsubscribeCloud();
            unsubscribeCloud = null;
        }

        $("#app").addClass("d-none");
        $("#loginScreen").removeClass("d-none");

        setSyncStatus("Disconnected", "offline");
    }
});


// =====================================
// LOGOUT
// =====================================

$("#logoutBtn").on("click", function () {

    if (confirm("Are you sure you want to logout?")) {
        auth.signOut();
    }
});


// =====================================
// NAVIGATION
// =====================================

$(".nav-link").on("click", function () {

    const page = $(this).data("page");

    $(".nav-link").removeClass("active");
    $(this).addClass("active");

    $(".page-section").removeClass("active");
    $("#page-" + page).addClass("active");

    $("#pageHeading").text($(this).text().trim());

    $("#sidebar").removeClass("show");

    refreshAll();
});

$("#menuToggle").on("click", function () {
    $("#sidebar").toggleClass("show");
});


// =====================================
// DASHBOARD
// =====================================

function showDashboard() {

    let collected = 0;
    let pending = 0;
    let totalExpenses = 0;

    payments.forEach(function (payment) {
        collected += Number(payment.amount);
    });

    dues.forEach(function (due) {
        pending += dueRemaining(due);
    });

    expenses.forEach(function (expense) {
        totalExpenses += Number(expense.amount);
    });

    salaries.forEach(function (salary) {
        totalExpenses += Number(salary.paid);
    });

    const opening = Number(settings.openingBalance || 0);
    const balance = opening + collected - totalExpenses;

    $("#statFlats").text(residents.length);
    $("#statCollected").text(money(collected));
    $("#statPending").text(money(pending));
    $("#statExpenses").text(money(totalExpenses));
    $("#statOpening").text(money(opening));
    $("#statBalance").text(money(balance));

    $("#welcomeDate").text(
        "Here is your building financial overview for " + getToday()
    );

    showReminders("#dashboardReminders");
    showRecentExpenses();
}

function showRecentExpenses() {

    let records = [];

    expenses.forEach(function (expense) {
        records.push({
            date: expense.date,
            name: expense.description,
            amount: expense.amount
        });
    });

    salaries.forEach(function (salary) {

        if (Number(salary.paid) > 0) {
            records.push({
                date: salary.date,
                name: salary.name + " Salary",
                amount: salary.paid
            });
        }
    });

    records.sort(function (a, b) {
        return String(b.date).localeCompare(String(a.date));
    });

    let html = "";

    records.slice(0, 6).forEach(function (record) {

        html += `
            <div class="reminder-row">
                <div>
                    <strong>${escapeHTML(record.name)}</strong>
                    <div class="text-muted">${escapeHTML(record.date)}</div>
                </div>
                <strong>${money(record.amount)}</strong>
            </div>
        `;
    });

    if (!html) {
        html = '<p class="empty-message">No expenses recorded.</p>';
    }

    $("#recentExpenses").html(html);
}


// =====================================
// RESIDENTS
// =====================================

function openResidentModal(id) {

    $("#residentForm")[0].reset();
    $("#residentId").val("");

    if (id) {

        const resident = getResident(id);

        if (!resident) {
            return;
        }

        $("#residentId").val(resident.id);
        $("#flatNo").val(resident.flat);
        $("#residentName").val(resident.name);
        $("#residentPhone").val(resident.phone);
        $("#monthlyFee").val(resident.fee);
    }

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("residentModal")
    ).show();
}

$("#residentForm").on("submit", function (event) {

    event.preventDefault();

    const id = $("#residentId").val();
    const flat = $("#flatNo").val().trim();
    const name = $("#residentName").val().trim();

    const duplicate = residents.find(function (resident) {
        return resident.flat.toLowerCase() === flat.toLowerCase()
            && resident.id !== id;
    });

    if (duplicate) {
        alert("This flat number already exists.");
        return;
    }

    const record = {
        id: id || getId(),
        flat: flat,
        name: name,
        phone: $("#residentPhone").val().trim(),
        fee: Number($("#monthlyFee").val())
    };

    if (id) {

        const index = residents.findIndex(function (resident) {
            return resident.id === id;
        });

        if (index !== -1) {
            residents[index] = record;
        }

    } else {

        residents.push(record);
    }

    // Create this month's due if it does not already exist.
    generateMonthlyDues();

    saveData();

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("residentModal")
    ).hide();

    this.reset();

    refreshAll();
});

function showResidents() {

    const search = $("#residentSearch").val().toLowerCase();

    let html = "";

    residents.forEach(function (resident) {

        const text = resident.name + " " + resident.flat;

        if (text.toLowerCase().includes(search)) {

            html += `
                <tr>
                    <td>${escapeHTML(resident.flat)}</td>
                    <td>${escapeHTML(resident.name)}</td>
                    <td>${escapeHTML(resident.phone)}</td>
                    <td>${money(resident.fee)}</td>
                    <td>
                        <button class="action-btn edit-btn" onclick="openResidentModal('${resident.id}')">Edit</button>
                        <button class="action-btn delete-btn" onclick="deleteResident('${resident.id}')">Delete</button>
                    </td>
                </tr>
            `;
        }
    });

    if (!html) {
        html = '<tr><td colspan="5" class="text-center">No residents found.</td></tr>';
    }

    $("#residentsTable").html(html);
}

function deleteResident(id) {

    const resident = getResident(id);

    if (!resident) {
        return;
    }

    if (confirm("Delete " + resident.name + "? Existing dues and payment history will remain.")) {

        residents = residents.filter(function (item) {
            return item.id !== id;
        });

        saveData();
        refreshAll();
    }
}

$("#residentSearch").on("input", showResidents);


// =====================================
// MAINTENANCE DUES
// =====================================

function showDues() {

    const search = $("#duesSearch").val().toLowerCase();
    const month = $("#duesMonth").val();

    let html = "";

    let monthTotal = 0;
    let monthCollected = 0;
    let monthRemaining = 0;

    dues.forEach(function (due) {

        const resident = getResident(due.residentId);

        const name = resident ? resident.name : "Deleted Resident";
        const flat = resident ? resident.flat : "";

        const paid = totalPaid(due.id);
        const remaining = dueRemaining(due);

        if (due.month === getCurrentMonth()) {
            monthTotal += Number(due.amount);
            monthCollected += paid;
            monthRemaining += remaining;
        }

        const searchText = name + " " + flat;

        if (month && due.month !== month) {
            return;
        }

        if (!searchText.toLowerCase().includes(search)) {
            return;
        }

        const status = dueStatus(due);

        let statusClass = "status-pending";

        if (status === "Paid") {
            statusClass = "status-paid";
        }

        if (status === "Partial") {
            statusClass = "status-partial";
        }

        html += `
            <tr>
                <td>${escapeHTML(due.date)}</td>
                <td>${escapeHTML(name)}<br><small>Flat ${escapeHTML(flat)}</small></td>
                <td>${escapeHTML(due.month)}</td>
                <td>${money(due.amount)}</td>
                <td>${money(paid)}</td>
                <td>${money(remaining)}</td>
                <td><span class="status ${statusClass}">${status}</span></td>
                <td>
                    ${remaining > 0 ? `<button class="action-btn pay-btn" onclick="openPaymentModal('${due.id}')">Receive</button>` : ""}
                    <button class="action-btn edit-btn" onclick="printDueReceipt('${due.id}')">Print</button>
                    <button class="action-btn delete-btn" onclick="deleteDue('${due.id}')">Delete</button>
                </td>
            </tr>
        `;
    });

    if (!html) {
        html = '<tr><td colspan="8" class="text-center">No dues found.</td></tr>';
    }

    $("#duesTable").html(html);

    $("#monthlyDueTotal").text(money(monthTotal));
    $("#monthlyDueCollected").text(money(monthCollected));
    $("#monthlyDueRemaining").text(money(monthRemaining));

    $("#dueGenerationInfo").text(
        "Automatic dues for " + getCurrentMonth() +
        " | Registered residents: " + residents.length
    );
}

function deleteDue(id) {

    const hasPayments = payments.some(function (payment) {
        return payment.dueId === id;
    });

    if (hasPayments) {
        alert("This due has payment records. Delete its payments first.");
        return;
    }

    if (confirm("Delete this due? It will not be recreated automatically until the next month.")) {

        dues = dues.filter(function (due) {
            return due.id !== id;
        });

        saveData();
        refreshAll();
    }
}

$("#duesSearch").on("input", showDues);
$("#duesMonth").on("change", showDues);


// =====================================
// PAYMENTS
// =====================================

function openPaymentModal(id) {

    const due = dues.find(function (item) {
        return item.id === id;
    });

    if (!due) {
        return;
    }

    $("#paymentForm")[0].reset();

    $("#paymentDueId").val(id);
    $("#paymentResident").val(getResidentName(due.residentId));
    $("#paymentDate").val(getToday());
    $("#paymentAmount").attr("max", dueRemaining(due));
    $("#paymentAmount").val(dueRemaining(due));
    $("#paymentReceivedBy").val(settings.supervisor || "");

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("paymentModal")
    ).show();
}

$("#paymentForm").on("submit", function (event) {

    event.preventDefault();

    const dueId = $("#paymentDueId").val();

    const due = dues.find(function (item) {
        return item.id === dueId;
    });

    if (!due) {
        return;
    }

    const amount = Number($("#paymentAmount").val());

    if (amount <= 0 || amount > dueRemaining(due)) {
        alert("Please enter a valid payment amount.");
        return;
    }

    const paymentId = getId();

    const payment = {
        id: paymentId,
        receiptNo: "RB-" + getToday().replace(/-/g, "") + "-" + paymentId.slice(-5),
        dueId: dueId,
        date: $("#paymentDate").val(),
        amount: amount,
        method: $("#paymentMethod").val(),
        receivedBy: $("#paymentReceivedBy").val().trim()
    };

    payments.push(payment);

    saveData();

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("paymentModal")
    ).hide();

    refreshAll();

    printPaymentReceipt(payment, due);
});


// =====================================
// EXPENSES
// =====================================

function openExpenseModal() {

    $("#expenseForm")[0].reset();

    dateInput("expenseDate");

    $("#expenseSupervisor").val(settings.supervisor || "");

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("expenseModal")
    ).show();
}

$("#expenseForm").on("submit", function (event) {

    event.preventDefault();

    const expense = {
        id: getId(),
        date: $("#expenseDate").val(),
        category: $("#expenseCategory").val(),
        description: $("#expenseDescription").val().trim(),
        paidTo: $("#expensePaidTo").val().trim(),
        amount: Number($("#expenseAmount").val()),
        supervisor: $("#expenseSupervisor").val().trim()
    };

    expenses.push(expense);

    saveData();

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("expenseModal")
    ).hide();

    refreshAll();

    printExpenseReceipt(expense);
});

function showExpenses() {

    let html = "";

    expenses.forEach(function (expense) {

        html += `
            <tr>
                <td>${escapeHTML(expense.date)}</td>
                <td>${escapeHTML(expense.category)}</td>
                <td>${escapeHTML(expense.description)}</td>
                <td>${escapeHTML(expense.paidTo)}</td>
                <td>${money(expense.amount)}</td>
                <td>${escapeHTML(expense.supervisor)}</td>
                <td>
                    <button class="action-btn edit-btn" onclick="printExpenseReceiptById('${expense.id}')">Print</button>
                    <button class="action-btn delete-btn" onclick="deleteRecord('expenses','${expense.id}')">Delete</button>
                </td>
            </tr>
        `;
    });

    if (!html) {
        html = '<tr><td colspan="7" class="text-center">No expenses recorded.</td></tr>';
    }

    $("#expensesTable").html(html);
}

function printExpenseReceiptById(id) {

    const expense = expenses.find(function (item) {
        return item.id === id;
    });

    if (expense) {
        printExpenseReceipt(expense);
    }
}


// =====================================
// SALARIES
// =====================================

function openSalaryModal() {

    $("#salaryForm")[0].reset();

    dateInput("salaryDate");

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("salaryModal")
    ).show();
}

$("#salaryForm").on("submit", function (event) {

    event.preventDefault();

    const total = Number($("#staffAmount").val());
    const paid = Number($("#salaryPaidAmount").val());

    if (paid > total) {
        alert("Paid amount cannot be greater than total salary.");
        return;
    }

    salaries.push({
        id: getId(),
        date: $("#salaryDate").val(),
        name: $("#staffName").val().trim(),
        role: $("#staffRole").val().trim(),
        total: total,
        paid: paid
    });

    saveData();

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("salaryModal")
    ).hide();

    refreshAll();
});

function showSalaries() {

    let html = "";

    salaries.forEach(function (salary) {

        html += `
            <tr>
                <td>${escapeHTML(salary.date)}</td>
                <td>${escapeHTML(salary.name)}</td>
                <td>${escapeHTML(salary.role)}</td>
                <td>${money(salary.total)}</td>
                <td>${money(salary.paid)}</td>
                <td>${money(Number(salary.total) - Number(salary.paid))}</td>
                <td>
                    <button class="action-btn delete-btn" onclick="deleteRecord('salaries','${salary.id}')">Delete</button>
                </td>
            </tr>
        `;
    });

    if (!html) {
        html = '<tr><td colspan="7" class="text-center">No salary records.</td></tr>';
    }

    $("#salaryTable").html(html);
}


// =====================================
// DELETE RECORD
// =====================================

function deleteRecord(type, id) {

    if (!confirm("Are you sure you want to delete this record?")) {
        return;
    }

    if (type === "expenses") {
        expenses = expenses.filter(function (item) {
            return item.id !== id;
        });
    }

    if (type === "salaries") {
        salaries = salaries.filter(function (item) {
            return item.id !== id;
        });
    }

    saveData();
    refreshAll();
}


// =====================================
// PREVIOUS COMMITTEE BALANCE
// =====================================

$("#openingForm").on("submit", function (event) {

    event.preventDefault();

    settings.openingBalance = Number($("#openingBalance").val());
    settings.openingDate = $("#openingDate").val();
    settings.openingNote = $("#openingNote").val().trim();

    saveData();
    refreshAll();

    alert("Previous committee balance saved.");
});

function showPreviousBalance() {

    $("#openingBalance").val(settings.openingBalance);
    $("#openingDate").val(settings.openingDate);
    $("#openingNote").val(settings.openingNote);
}


// =====================================
// SETTINGS
// =====================================

$("#saveSettings").on("click", function () {

    settings.supervisor = $("#supervisorName").val().trim();
    settings.approvedBy = $("#approvedBy").val().trim();
    settings.paperSize = $("#paperSize").val();

    saveData();

    alert("Settings saved successfully.");
});

function showSettings() {

    $("#supervisorName").val(settings.supervisor);
    $("#approvedBy").val(settings.approvedBy);
    $("#paperSize").val(settings.paperSize || "80");
}


// =====================================
// CHANGE PASSWORD
// =====================================

$("#changePassword").on("click", function () {

    const oldPassword = $("#oldPassword").val();
    const newPassword = $("#newPassword").val();
    const confirmPassword = $("#confirmPassword").val();

    if (!oldPassword || !newPassword || !confirmPassword) {
        alert("Please fill all password fields.");
        return;
    }

    if (newPassword.length < 6) {
        alert("New password must contain at least 6 characters.");
        return;
    }

    if (newPassword !== confirmPassword) {
        alert("New password and confirm password do not match.");
        return;
    }

    const user = auth.currentUser;

    if (!user) {
        alert("Please login again.");
        return;
    }

    const credential = firebase.auth.EmailAuthProvider.credential(
        user.email,
        oldPassword
    );

    user.reauthenticateWithCredential(credential)

        .then(function () {
            return user.updatePassword(newPassword);
        })

        .then(function () {

            $("#oldPassword").val("");
            $("#newPassword").val("");
            $("#confirmPassword").val("");

            alert("Password updated successfully.");
        })

        .catch(function (error) {

            console.error(error);

            if (error.code === "auth/wrong-password" ||
                error.code === "auth/invalid-credential") {
                alert("Current password is incorrect.");
            } else {
                alert("Password update failed: " + error.message);
            }
        });
});


// =====================================
// CLEAR ALL DATA
// =====================================

$("#clearAllData").on("click", function () {

    const answer = prompt(
        "This will permanently delete all system records. Type DELETE to confirm."
    );

    if (answer !== "DELETE") {
        alert("Data was not deleted.");
        return;
    }

    clearTimeout(saveTimer);

    residents = [];
    dues = [];
    payments = [];
    expenses = [];
    salaries = [];

    settings = {
        supervisor: "",
        approvedBy: "",
        openingBalance: 0,
        openingDate: "",
        openingNote: "",
        paperSize: "80"
    };

    saveData();
    refreshAll();

    alert("All system records have been cleared.");
});


// =====================================
// PENDING REMINDERS
// =====================================

function showReminders(element) {

    let html = "";

    dues.forEach(function (due) {

        const remaining = dueRemaining(due);

        if (remaining > 0) {

            html += `
                <div class="reminder-row">
                    <div>
                        <strong>${escapeHTML(getResidentName(due.residentId))}</strong>
                        <div class="text-muted">${escapeHTML(due.month)}</div>
                    </div>
                    <strong class="text-danger">${money(remaining)}</strong>
                </div>
            `;
        }
    });

    if (!html) {
        html = '<p class="empty-message">No pending dues.</p>';
    }

    $(element).html(html);
}


// =====================================
// CASHBOOK
// =====================================

function getCashbookRecords() {

    let records = [];

    if (Number(settings.openingBalance) > 0) {

        records.push({
            date: settings.openingDate || "",
            detail: "Previous Committee Opening Balance",
            income: Number(settings.openingBalance),
            expense: 0
        });
    }

    payments.forEach(function (payment) {

        const due = dues.find(function (item) {
            return item.id === payment.dueId;
        });

        records.push({
            date: payment.date,
            detail: "Maintenance Payment - " +
                getResidentName(due ? due.residentId : ""),
            income: Number(payment.amount),
            expense: 0
        });
    });

    expenses.forEach(function (expense) {

        records.push({
            date: expense.date,
            detail: expense.category + " - " + expense.description,
            income: 0,
            expense: Number(expense.amount)
        });
    });

    salaries.forEach(function (salary) {

        if (Number(salary.paid) > 0) {

            records.push({
                date: salary.date,
                detail: "Salary - " + salary.name,
                income: 0,
                expense: Number(salary.paid)
            });
        }
    });

    records.sort(function (a, b) {
        return String(a.date).localeCompare(String(b.date));
    });

    return records;
}

function showCashbook() {

    const records = getCashbookRecords();

    let balance = 0;
    let html = "";

    records.forEach(function (record) {

        balance += record.income;
        balance -= record.expense;

        html += `
            <tr>
                <td>${escapeHTML(record.date)}</td>
                <td>${escapeHTML(record.detail)}</td>
                <td class="text-success">${record.income ? money(record.income) : "-"}</td>
                <td class="text-danger">${record.expense ? money(record.expense) : "-"}</td>
                <td><strong>${money(balance)}</strong></td>
            </tr>
        `;
    });

    if (!html) {
        html = '<tr><td colspan="5" class="text-center">No cashbook records.</td></tr>';
    }

    $("#cashbookTable").html(html);
}


// =====================================
// PRINT FUNCTIONS
// =====================================

function printDocument(title, content) {

    const supervisor = settings.supervisor || "________________";
    const approved = settings.approvedBy || "________________";

    const paper = settings.paperSize === "58" ? "58" : "80";

    $("#printArea")
        .removeClass("paper-58 paper-80")
        .addClass("paper-" + paper)
        .html(`
            <h2>Rabia Blessing</h2>
            <h4>Building Committee</h4>
            <hr>

            <h3>${escapeHTML(title)}</h3>

            ${content}

            <div class="print-signatures">
                <div>Received By / Supervisor: ${escapeHTML(supervisor)}</div>
                <div>Approved By: ${escapeHTML(approved)}</div>
                <div>Committee Signature: __________________</div>
            </div>

            <p style="margin-top:15px;text-align:center;">
                Generated: ${escapeHTML(getDateTime())}
            </p>
        `);

    window.print();
}

function printPaymentReceipt(payment, due) {

    const resident = getResident(due.residentId);

    const paid = totalPaid(due.id);
    const remaining = dueRemaining(due);

    const receiptNo = payment.receiptNo || payment.id;

    const content = `
        <p><strong>Receipt No:</strong> ${escapeHTML(receiptNo)}</p>
        <p><strong>Date:</strong> ${escapeHTML(payment.date)}</p>
        <p><strong>Resident:</strong> ${escapeHTML(resident ? resident.name : "Deleted Resident")}</p>
        <p><strong>Flat Number:</strong> ${escapeHTML(resident ? resident.flat : "")}</p>
        <p><strong>Maintenance Month:</strong> ${escapeHTML(due.month)}</p>
        <p><strong>Description:</strong> ${escapeHTML(due.description || "Monthly Maintenance")}</p>

        <hr>

        <p><strong>Total Due:</strong> ${money(due.amount)}</p>
        <p><strong>Paid To Date:</strong> ${money(paid)}</p>
        <p><strong>Remaining:</strong> ${money(remaining)}</p>

        <div class="receipt-total">
            PAYMENT RECEIVED: ${money(payment.amount)}
        </div>

        <p><strong>Payment Method:</strong> ${escapeHTML(payment.method)}</p>
        <p><strong>Received By:</strong> ${escapeHTML(payment.receivedBy)}</p>
        <p><strong>Status:</strong> ${escapeHTML(dueStatus(due))}</p>

        <p class="receipt-thanks">Thank you for your payment!</p>
    `;

    printDocument("Maintenance Payment Receipt", content);
}

function printDueReceipt(id) {

    const due = dues.find(function (item) {
        return item.id === id;
    });

    if (!due) {
        return;
    }

    const resident = getResident(due.residentId);

    const content = `
        <p><strong>Resident:</strong> ${escapeHTML(resident ? resident.name : "Deleted Resident")}</p>
        <p><strong>Flat Number:</strong> ${escapeHTML(resident ? resident.flat : "")}</p>
        <p><strong>Month:</strong> ${escapeHTML(due.month)}</p>
        <p><strong>Due Date:</strong> ${escapeHTML(due.date)}</p>
        <p><strong>Description:</strong> ${escapeHTML(due.description || "Monthly Maintenance")}</p>

        <hr>

        <p><strong>Total Due:</strong> ${money(due.amount)}</p>
        <p><strong>Paid:</strong> ${money(totalPaid(due.id))}</p>
        <p><strong>Remaining:</strong> ${money(dueRemaining(due))}</p>
        <p><strong>Status:</strong> ${escapeHTML(dueStatus(due))}</p>
    `;

    printDocument("Maintenance Due Statement", content);
}

function printExpenseReceipt(expense) {

    const content = `
        <p><strong>Date:</strong> ${escapeHTML(expense.date)}</p>
        <p><strong>Category:</strong> ${escapeHTML(expense.category)}</p>
        <p><strong>Description:</strong> ${escapeHTML(expense.description)}</p>
        <p><strong>Paid To:</strong> ${escapeHTML(expense.paidTo)}</p>

        <div class="receipt-total">
            AMOUNT PAID: ${money(expense.amount)}
        </div>

        <p><strong>Supervisor:</strong> ${escapeHTML(expense.supervisor)}</p>
    `;

    printDocument("Expense Receipt", content);
}


// =====================================
// PRINT CASHBOOK
// =====================================

$("#printCashbook").on("click", function () {

    const records = getCashbookRecords();

    let balance = 0;

    let html = `
        <table>
            <tr>
                <th>Date</th>
                <th>Details</th>
                <th>Income</th>
                <th>Expense</th>
                <th>Balance</th>
            </tr>
    `;

    records.forEach(function (record) {

        balance += record.income - record.expense;

        html += `
            <tr>
                <td>${escapeHTML(record.date)}</td>
                <td>${escapeHTML(record.detail)}</td>
                <td>${money(record.income)}</td>
                <td>${money(record.expense)}</td>
                <td>${money(balance)}</td>
            </tr>
        `;
    });

    html += "</table>";

    printDocument("Cashbook Report", html);
});


// =====================================
// MONTHLY REPORT
// =====================================

$("#printMonthlyReport").on("click", function () {

    let collected = 0;
    let expenseTotal = 0;
    let pending = 0;

    payments.forEach(function (payment) {
        collected += Number(payment.amount);
    });

    dues.forEach(function (due) {
        pending += dueRemaining(due);
    });

    expenses.forEach(function (expense) {
        expenseTotal += Number(expense.amount);
    });

    salaries.forEach(function (salary) {
        expenseTotal += Number(salary.paid);
    });

    const balance = Number(settings.openingBalance) + collected - expenseTotal;

    const content = `
        <table>
            <tr><th>Description</th><th>Amount</th></tr>
            <tr><td>Previous Committee Balance</td><td>${money(settings.openingBalance)}</td></tr>
            <tr><td>Total Maintenance Collected</td><td>${money(collected)}</td></tr>
            <tr><td>Total Expenses</td><td>${money(expenseTotal)}</td></tr>
            <tr><td>Pending Dues</td><td>${money(pending)}</td></tr>
            <tr><th>Available Balance</th><th>${money(balance)}</th></tr>
        </table>

        <p><strong>Total Residents:</strong> ${residents.length}</p>
        <p><strong>Total Due Records:</strong> ${dues.length}</p>
        <p><strong>Supervisor:</strong> ${escapeHTML(settings.supervisor)}</p>
        <p><strong>Approved By:</strong> ${escapeHTML(settings.approvedBy)}</p>
    `;

    printDocument("Committee Financial Report", content);
});


// =====================================
// REFRESH ALL SECTIONS
// =====================================

function refreshAll() {

    showDashboard();
    showResidents();
    showDues();
    showExpenses();
    showSalaries();
    showCashbook();
    showPreviousBalance();
    showSettings();

    showReminders("#allReminders");
}


// =====================================
// INITIAL PAGE SETUP
// =====================================

$(document).ready(function () {

    $("#todayText").text(getToday());

    $("#duesMonth").val(getCurrentMonth());

    dateInput("expenseDate");
    dateInput("salaryDate");
    dateInput("paymentDate");

});