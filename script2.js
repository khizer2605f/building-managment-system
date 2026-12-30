
let residents = JSON.parse(localStorage.getItem("residents")) || [];
let dues = JSON.parse(localStorage.getItem("dues")) || [];
let payments = JSON.parse(localStorage.getItem("payments")) || [];
let expenses = JSON.parse(localStorage.getItem("expenses")) || [];
let salaries = JSON.parse(localStorage.getItem("salaries")) || [];
let repairs = JSON.parse(localStorage.getItem("repairs")) || [];

let settings = JSON.parse(localStorage.getItem("settings")) || {
    supervisor: "",
    approvedBy: ""
};

function getToday() {
    let d = new Date();
    let year = d.getFullYear();
    let month = String(d.getMonth() + 1).padStart(2, "0");
    let day = String(d.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
}

const today = getToday();
const currentMonth = today.substring(0, 7);

function getId() {
    return Date.now().toString() + Math.floor(Math.random() * 1000);
}

function money(amount) {
    return "Rs. " + Number(amount || 0).toLocaleString("en-PK");
}

function safe(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (c) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[c];
    });
}

function saveData() {
    localStorage.setItem("residents", JSON.stringify(residents));
    localStorage.setItem("dues", JSON.stringify(dues));
    localStorage.setItem("payments", JSON.stringify(payments));
    localStorage.setItem("expenses", JSON.stringify(expenses));
    localStorage.setItem("salaries", JSON.stringify(salaries));
    localStorage.setItem("repairs", JSON.stringify(repairs));
    localStorage.setItem("settings", JSON.stringify(settings));

    showAllData();
}

function remaining(due) {
    return Math.max(0, Number(due.amount) - Number(due.paid || 0));
}

function status(due) {
    if (remaining(due) === 0) {
        return "Paid";
    } else if (Number(due.paid) > 0) {
        return "Partially Paid";
    } else {
        return "Pending";
    }
}

function supervisorName() {
    return settings.supervisor || "Supervisor";
}

function makeTable(headers, rows) {
    if (rows.length === 0) {
        return "<p class='text-center text-muted py-3'>No records found.</p>";
    }

    let html = "<div class='table-responsive'><table class='table'>";
    html += "<thead><tr>";

    headers.forEach(function (h) {
        html += "<th>" + h + "</th>";
    });

    html += "</tr></thead><tbody>";

    rows.forEach(function (row) {
        html += "<tr>" + row + "</tr>";
    });

    html += "</tbody></table></div>";

    return html;
}

/* Login */

/* Login */

$(document).ready(function () {

    if (localStorage.getItem("rbLogin") === "true") {

        $("#loginScreen").addClass("d-none");
        $("#app").removeClass("d-none");

        startApp();

    } else {

        $("#loginScreen").removeClass("d-none");
        $("#app").addClass("d-none");

    }

});

$("#loginForm").submit(function (e) {

    e.preventDefault();

    if ($("#loginUser").val() === "admin" &&
        $("#loginPass").val() === "rb1234") {

        localStorage.setItem("rbLogin", "true");

        $("#loginScreen").addClass("d-none");
        $("#app").removeClass("d-none");

        $("#loginError").text("");

        startApp();

    } else {

        $("#loginError").text("Incorrect username or password.");

    }

});

/* Logout */

$("#logoutBtn").click(function () {

    localStorage.removeItem("rbLogin");

    $("#app").addClass("d-none");
    $("#loginScreen").removeClass("d-none");

    $("#loginPass").val("");
    $("#loginUser").val("");

});

/* Start */

function startApp() {
    $("#todayText").text(new Date().toLocaleDateString());

    $("#duesMonth").val(currentMonth);
    $("#dueMonth").val(currentMonth);
    $("#expenseDate").val(today);
    $("#repairDate").val(today);
    $("#paymentDate").val(today);
    $("#salaryDate").val(currentMonth);

    $("#supervisorName").val(settings.supervisor);
    $("#approvedBy").val(settings.approvedBy);

    showPage("dashboard");
    showAllData();
}

/* Navigation */

$(".nav-link").click(function () {
    let page = $(this).data("page");

    showPage(page);
    $("#sidebar").removeClass("open");
});

$("#menuToggle").click(function () {
    $("#sidebar").toggleClass("open");
});

function showPage(page) {
    $(".page-section").addClass("d-none");
    $("#page-" + page).removeClass("d-none");

    $(".nav-link").removeClass("active");
    $('.nav-link[data-page="' + page + '"]').addClass("active");

    $("#pageHeading").text(page.replace(/([A-Z])/g, " $1"));

    showAllData();
}

/* Residents */

$("#residentForm").submit(function (e) {
    e.preventDefault();

    let id = $("#residentId").val();

    let resident = {
        id: id || getId(),
        flat: $("#flatNo").val().trim(),
        name: $("#residentName").val().trim(),
        phone: $("#residentPhone").val().trim(),
        fee: Number($("#monthlyFee").val())
    };

    let exists = residents.some(function (r) {
        return r.flat.toLowerCase() === resident.flat.toLowerCase()
            && r.id !== id;
    });

    if (exists) {
        alert("This flat number already exists.");
        return;
    }

    if (id) {
        residents = residents.map(function (r) {
            return r.id === id ? resident : r;
        });
    } else {
        residents.push(resident);
    }

    bootstrap.Modal.getInstance(document.getElementById("residentModal")).hide();

    this.reset();
    $("#residentId").val("");

    saveData();
});

$("#residentModal").on("show.bs.modal", function (e) {
    if (e.relatedTarget) {
        $("#residentForm")[0].reset();
        $("#residentId").val("");
    }
});

function editResident(id) {
    let r = residents.find(function (item) {
        return item.id === id;
    });

    if (!r) return;

    $("#residentId").val(r.id);
    $("#flatNo").val(r.flat);
    $("#residentName").val(r.name);
    $("#residentPhone").val(r.phone);
    $("#monthlyFee").val(r.fee);

    bootstrap.Modal.getOrCreateInstance(document.getElementById("residentModal")).show();
}

function deleteResident(id) {
    if (confirm("Delete this resident? Existing maintenance and payment history will remain.")) {
        residents = residents.filter(function (r) {
            return r.id !== id;
        });

        saveData();
    }
}

function renderResidents() {
    let search = ($("#residentSearch").val() || "").toLowerCase();

    let list = residents.filter(function (r) {
        return (r.flat + r.name + r.phone).toLowerCase().includes(search);
    });

    let rows = list.map(function (r) {
        return `
            <td>${safe(r.flat)}</td>
            <td>${safe(r.name)}</td>
            <td>${safe(r.phone)}</td>
            <td>${money(r.fee)}</td>
            <td>
                <button class="action-btn" onclick="editResident('${r.id}')">Edit</button>
                <button class="action-btn delete-btn" onclick="deleteResident('${r.id}')">Delete</button>
            </td>
        `;
    });

    $("#residentsTable").html(
        makeTable(["Flat", "Resident", "Phone", "Monthly Fee", "Actions"], rows)
    );
}

/* Manual Maintenance Dues */

function renderDueResidents() {
    let html = '<option value="">Select Resident</option>';

    residents.forEach(function (r) {
        html += `<option value="${r.id}">${safe(r.flat)} - ${safe(r.name)}</option>`;
    });

    $("#dueResident").html(html);
}

$("#dueForm").submit(function (e) {
    e.preventDefault();

    let residentId = $("#dueResident").val();
    let month = $("#dueMonth").val();
    let amount = Number($("#dueAmount").val());
    let description = $("#dueDescription").val().trim();

    let resident = residents.find(function (r) {
        return r.id === residentId;
    });

    if (!resident) {
        alert("Please select a resident.");
        return;
    }

    if (!month || amount <= 0) {
        alert("Enter month and a valid amount.");
        return;
    }

    let alreadyExists = dues.some(function (d) {
        return d.residentId === residentId && d.month === month;
    });

    if (alreadyExists) {
        alert("This resident already has a maintenance record for this month.");
        return;
    }

    dues.push({
        id: getId(),
        residentId: resident.id,
        flat: resident.flat,
        name: resident.name,
        month: month,
        amount: amount,
        paid: 0,
        description: description
    });

    saveData();

    this.reset();
    $("#dueMonth").val(currentMonth);
    $("#duesMonth").val(month);

    renderDues();

    alert("Maintenance due saved successfully.");
});

function deleteDue(id) {
    if (confirm("Delete this maintenance record and its payment history?")) {
        dues = dues.filter(function (d) {
            return d.id !== id;
        });

        payments = payments.filter(function (p) {
            return p.dueId !== id;
        });

        saveData();
        alert("Maintenance record deleted.");
    }
}

function renderDues() {
    let month = $("#duesMonth").val() || currentMonth;
    let search = ($("#duesSearch").val() || "").toLowerCase();

    let list = dues.filter(function (d) {
        return d.month === month &&
            (d.flat + d.name).toLowerCase().includes(search);
    });

    let rows = list.map(function (d) {
        let currentStatus = status(d);

        return `
            <td>${safe(d.month)}</td>
            <td>${safe(d.flat)}</td>
            <td>${safe(d.name)}</td>
            <td>${safe(d.description || "Monthly Maintenance")}</td>
            <td>${money(d.amount)}</td>
            <td>${money(d.paid)}</td>
            <td>${money(remaining(d))}</td>
            <td><span class="status ${currentStatus === "Paid" ? "status-paid" : currentStatus === "Pending" ? "status-pending" : "status-partial"}">${currentStatus}</span></td>
            <td>
                ${remaining(d) > 0 ? `<button class="action-btn" onclick="receivePayment('${d.id}')">Receive</button>` : "Complete"}
                <button class="action-btn delete-btn" onclick="deleteDue('${d.id}')">Delete</button>
            </td>
        `;
    });

    $("#duesTable").html(
        makeTable(["Month", "Flat", "Resident", "Description", "Demand", "Received", "Remaining", "Status", "Actions"], rows)
    );
}

/* Payments */

function receivePayment(id) {
    let d = dues.find(function (item) {
        return item.id === id;
    });

    if (!d) return;

    $("#paymentDueId").val(d.id);
    $("#paymentResident").val(d.name + " - " + d.flat);
    $("#paymentAmount").val(remaining(d));
    $("#paymentAmount").attr("max", remaining(d));
    $("#paymentDate").val(today);
    $("#paymentReceivedBy").val(supervisorName());

    bootstrap.Modal.getOrCreateInstance(document.getElementById("paymentModal")).show();
}

$("#paymentForm").submit(function (e) {
    e.preventDefault();

    let due = dues.find(function (d) {
        return d.id === $("#paymentDueId").val();
    });

    if (!due) return;

    let amount = Number($("#paymentAmount").val());

    if (amount <= 0 || amount > remaining(due)) {
        alert("Enter a valid payment amount.");
        return;
    }

    let payment = {
        id: getId(),
        dueId: due.id,
        date: $("#paymentDate").val(),
        amount: amount,
        method: $("#paymentMethod").val(),
        receivedBy: $("#paymentReceivedBy").val() || supervisorName()
    };

    payments.push(payment);
    due.paid = Number(due.paid || 0) + amount;

    saveData();

    bootstrap.Modal.getInstance(document.getElementById("paymentModal")).hide();

    printReceipt(payment, due);

    this.reset();
});

/* Expenses */

$("#expenseForm").submit(function (e) {
    e.preventDefault();

    let expense = {
        id: getId(),
        date: $("#expenseDate").val(),
        category: $("#expenseCategory").val(),
        description: $("#expenseDescription").val(),
        paidTo: $("#expensePaidTo").val(),
        amount: Number($("#expenseAmount").val()),
        supervisor: $("#expenseSupervisor").val() || supervisorName()
    };

    if (expense.amount <= 0) {
        alert("Enter a valid amount.");
        return;
    }

    expenses.push(expense);

    saveData();

    bootstrap.Modal.getInstance(document.getElementById("expenseModal")).hide();

    this.reset();
    $("#expenseDate").val(today);
});

function deleteExpense(id) {
    if (confirm("Delete this expense record?")) {
        expenses = expenses.filter(function (e) {
            return e.id !== id;
        });

        saveData();
    }
}

function renderExpenses() {
    let rows = expenses.slice().reverse().map(function (x) {
        return `
            <td>${safe(x.date)}</td>
            <td>${safe(x.category)}</td>
            <td>${safe(x.description)}</td>
            <td>${safe(x.paidTo)}</td>
            <td>${money(x.amount)}</td>
            <td>${safe(x.supervisor)}</td>
            <td><button class="action-btn delete-btn" onclick="deleteExpense('${x.id}')">Delete</button></td>
        `;
    });

    $("#expensesTable").html(
        makeTable(["Date", "Category", "Description", "Paid To", "Amount", "Supervisor", "Action"], rows)
    );
}

/* Staff Salaries */

$("#salaryForm").submit(function (e) {
    e.preventDefault();

    let amount = Number($("#staffAmount").val());
    let paid = Number($("#salaryPaidAmount").val());

    if (amount <= 0 || paid < 0 || paid > amount) {
        alert("Enter valid salary and paid amount.");
        return;
    }

    let salary = {
        id: getId(),
        month: $("#salaryDate").val(),
        name: $("#staffName").val(),
        role: $("#staffRole").val(),
        amount: amount,
        paid: paid
    };

    salaries.push(salary);

    if (paid > 0) {
        expenses.push({
            id: getId(),
            sourceId: salary.id,
            sourceType: "salary",
            date: today,
            category: "Staff Salary",
            description: salary.role + " salary - " + salary.month,
            paidTo: salary.name,
            amount: paid,
            supervisor: supervisorName()
        });
    }

    saveData();

    bootstrap.Modal.getInstance(document.getElementById("salaryModal")).hide();
    this.reset();
    $("#salaryDate").val(currentMonth);
    $("#salaryPaidAmount").val(0);
});

function deleteSalary(id) {
    if (confirm("Delete this salary record and its linked payment expense?")) {
        salaries = salaries.filter(function (s) {
            return s.id !== id;
        });

        expenses = expenses.filter(function (e) {
            return !(e.sourceType === "salary" && e.sourceId === id);
        });

        saveData();
    }
}

function renderSalary() {
    let rows = salaries.slice().reverse().map(function (s) {
        let balance = Number(s.amount) - Number(s.paid);
        let currentStatus = balance === 0 ? "Paid" : s.paid > 0 ? "Partially Paid" : "Pending";

        return `
            <td>${safe(s.month)}</td>
            <td>${safe(s.name)}</td>
            <td>${safe(s.role)}</td>
            <td>${money(s.amount)}</td>
            <td>${money(s.paid)}</td>
            <td>${money(balance)}</td>
            <td>${currentStatus}</td>
            <td><button class="action-btn delete-btn" onclick="deleteSalary('${s.id}')">Delete</button></td>
        `;
    });

    $("#salaryTable").html(
        makeTable(["Month", "Staff", "Role", "Salary", "Paid", "Remaining", "Status", "Action"], rows)
    );
}

/* Repair and Renovation */

$("#repairForm").submit(function (e) {
    e.preventDefault();

    let cost = Number($("#repairCost").val());
    let paid = Number($("#repairPaid").val());

    if (cost < 0 || paid < 0 || paid > cost) {
        alert("Enter valid repair cost and paid amount.");
        return;
    }

    let repair = {
        id: getId(),
        date: $("#repairDate").val(),
        category: $("#repairCategory").val(),
        description: $("#repairDescription").val(),
        contractor: $("#repairContractor").val(),
        cost: cost,
        paid: paid,
        supervisor: $("#repairSupervisor").val() || supervisorName()
    };

    repairs.push(repair);

    if (paid > 0) {
        expenses.push({
            id: getId(),
            sourceId: repair.id,
            sourceType: "repair",
            date: repair.date,
            category: repair.category,
            description: repair.description,
            paidTo: repair.contractor,
            amount: paid,
            supervisor: repair.supervisor
        });
    }

    saveData();

    bootstrap.Modal.getInstance(document.getElementById("repairModal")).hide();

    this.reset();
    $("#repairDate").val(today);
    $("#repairPaid").val(0);
});

function deleteRepair(id) {
    if (confirm("Delete this repair record and its linked payment expense?")) {
        repairs = repairs.filter(function (r) {
            return r.id !== id;
        });

        expenses = expenses.filter(function (e) {
            return !(e.sourceType === "repair" && e.sourceId === id);
        });

        saveData();
    }
}

function renderRepairs() {
    let rows = repairs.slice().reverse().map(function (r) {
        return `
            <td>${safe(r.date)}</td>
            <td>${safe(r.category)}</td>
            <td>${safe(r.description)}</td>
            <td>${safe(r.contractor)}</td>
            <td>${money(r.cost)}</td>
            <td>${money(r.paid)}</td>
            <td>${money(r.cost - r.paid)}</td>
            <td>${safe(r.supervisor)}</td>
            <td><button class="action-btn delete-btn" onclick="deleteRepair('${r.id}')">Delete</button></td>
        `;
    });

    $("#repairsTable").html(
        makeTable(["Date", "Category", "Details", "Contractor", "Total Cost", "Paid", "Remaining", "Supervisor", "Action"], rows)
    );
}

/* Supervisor Settings */

$("#saveSettings").click(function () {
    settings.supervisor = $("#supervisorName").val().trim();
    settings.approvedBy = $("#approvedBy").val().trim();

    saveData();
    alert("Supervisor and approval details saved.");
});

/* Reminders */

function renderReminders() {
    let pending = dues.filter(function (d) {
        return remaining(d) > 0;
    });

    if (pending.length === 0) {
        return "<p class='text-muted'>No pending dues.</p>";
    }

    let html = "";

    pending.forEach(function (d) {
        html += `
            <div class="reminder-item">
                <div>
                    <b>${safe(d.flat)} - ${safe(d.name)}</b>
                    <small>${safe(d.month)}</small>
                </div>
                <strong class="reminder-amount">${money(remaining(d))}</strong>
            </div>
        `;
    });

    return html;
}

/* Cash Book */

function renderCashbook() {
    let income = payments.reduce(function (sum, p) {
        return sum + Number(p.amount || 0);
    }, 0);

    let outgoing = expenses.reduce(function (sum, e) {
        return sum + Number(e.amount || 0);
    }, 0);

    let transactions = [];

    payments.forEach(function (p) {
        let due = dues.find(function (d) {
            return d.id === p.dueId;
        });

        transactions.push({
            date: p.date,
            details: "Maintenance - " + (due ? due.name + " / Flat " + due.flat : "Resident payment"),
            income: p.amount,
            expense: 0
        });
    });

    expenses.forEach(function (e) {
        transactions.push({
            date: e.date,
            details: e.category + " - " + e.description + " / " + e.paidTo,
            income: 0,
            expense: e.amount
        });
    });

    transactions.sort(function (a, b) {
        return a.date.localeCompare(b.date);
    });

    let rows = transactions.map(function (t) {
        return `
            <td>${safe(t.date)}</td>
            <td>${safe(t.details)}</td>
            <td>${t.income ? money(t.income) : "-"}</td>
            <td>${t.expense ? money(t.expense) : "-"}</td>
        `;
    });

    rows.push(`
        <td colspan="2"><b>Total</b></td>
        <td><b>${money(income)}</b></td>
        <td><b>${money(outgoing)}</b></td>
    `);

    $("#cashbookTable").html(
        makeTable(["Date", "Details", "Income", "Expense"], rows)
    );

    $("#statCollected").text(money(income));
    $("#statExpenses").text(money(outgoing));
    $("#statBalance").text(money(income - outgoing));
}

/* Dashboard */

function renderDashboard() {
    $("#statFlats").text(residents.length);

    let pending = dues.reduce(function (sum, d) {
        return sum + remaining(d);
    }, 0);

    $("#statPending").text(money(pending));

    $("#dashboardReminders").html(renderReminders());

    let rows = expenses.slice(-5).reverse().map(function (e) {
        return `
            <td>${safe(e.date)}</td>
            <td>${safe(e.category)}</td>
            <td>${safe(e.description)}</td>
            <td>${money(e.amount)}</td>
        `;
    });

    $("#recentExpenses").html(
        makeTable(["Date", "Category", "Description", "Amount"], rows)
    );
}

/* Update All Tables */

function showAllData() {
    renderDueResidents();
    renderResidents();
    renderDues();
    renderExpenses();
    renderSalary();
    renderRepairs();
    renderCashbook();
    renderDashboard();

    $("#allReminders").html(renderReminders());
}

/* Search */

$("#residentSearch").on("input", renderResidents);
$("#duesSearch").on("input", renderDues);
$("#duesMonth").on("change", renderDues);

/* Printing */

function printDocument(title, content) {
    let w = window.open("", "_blank");

    if (!w) {
        alert("Please allow pop-ups to print.");
        return;
    }

    w.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>${safe(title)}</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 30px;
                    color: #222;
                }
                h1, h2 {
                    text-align: center;
                }
                h1 {
                    color: #102b40;
                    margin-bottom: 5px;
                }
                h2 {
                    font-size: 17px;
                    margin-bottom: 25px;
                }
                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 20px;
                }
                th, td {
                    border: 1px solid #888;
                    padding: 9px;
                    text-align: left;
                    font-size: 12px;
                }
                th {
                    background: #eee;
                }
                .signatures {
                    display: flex;
                    justify-content: space-between;
                    gap: 25px;
                    margin-top: 85px;
                }
                .signatures div {
                    width: 30%;
                    border-top: 1px solid #222;
                    padding-top: 8px;
                    text-align: center;
                }
                .report-info {
                    line-height: 1.9;
                }
                @media print {
                    body { padding: 10px; }
                }
            </style>
        </head>
        <body>
            ${content}
            <script>
                window.onload = function() {
                    window.print();
                };
            <\/script>
        </body>
        </html>
    `);

    w.document.close();
}

/* Maintenance Receipt */

function printReceipt(payment, due) {
    let content = `
        <h1>RABIA BLESSING</h1>
        <h2>BUILDING COMMITTEE - PAYMENT RECEIPT</h2>

        <div class="report-info">
            <p><b>Receipt Number:</b> ${safe(payment.id)}</p>
            <p><b>Payment Date:</b> ${safe(payment.date)}</p>
            <p><b>Resident Name:</b> ${safe(due.name)}</p>
            <p><b>Flat Number:</b> ${safe(due.flat)}</p>
            <p><b>Maintenance Month:</b> ${safe(due.month)}</p>
            <p><b>Description:</b> ${safe(due.description || "Monthly Maintenance")}</p>
        </div>

        <table>
            <tr><th>Details</th><th>Amount</th></tr>
            <tr><td>Total Maintenance</td><td>${money(due.amount)}</td></tr>
            <tr><td>Payment Received Now</td><td>${money(payment.amount)}</td></tr>
            <tr><td>Total Received</td><td>${money(due.paid)}</td></tr>
            <tr><td>Remaining Balance</td><td>${money(remaining(due))}</td></tr>
        </table>

        <p><b>Payment Method:</b> ${safe(payment.method)}</p>
        <p><b>Received By:</b> ${safe(payment.receivedBy)}</p>
        <p><b>Supervisor:</b> ${safe(supervisorName())}</p>
        <p><b>Approved By:</b> ${safe(settings.approvedBy || "________________")}</p>

        <div class="signatures">
            <div>Resident Signature</div>
            <div>Received By</div>
            <div>Approved By</div>
        </div>
    `;

    printDocument("Maintenance Receipt", content);
}

/* Print Cash Book */

$("#printCashbook").click(function () {
    let transactions = [];

    payments.forEach(function (p) {
        let due = dues.find(function (d) {
            return d.id === p.dueId;
        });

        transactions.push({
            date: p.date,
            details: "Maintenance received - " + (due ? due.name + " / " + due.flat : "Resident"),
            income: Number(p.amount),
            expense: 0
        });
    });

    expenses.forEach(function (e) {
        transactions.push({
            date: e.date,
            details: e.category + " - " + e.description + " - Paid to: " + e.paidTo,
            income: 0,
            expense: Number(e.amount)
        });
    });

    transactions.sort(function (a, b) {
        return a.date.localeCompare(b.date);
    });

    let totalIncome = 0;
    let totalExpense = 0;
    let rows = "";

    transactions.forEach(function (t) {
        totalIncome += t.income;
        totalExpense += t.expense;

        rows += `
            <tr>
                <td>${safe(t.date)}</td>
                <td>${safe(t.details)}</td>
                <td>${t.income ? money(t.income) : "-"}</td>
                <td>${t.expense ? money(t.expense) : "-"}</td>
            </tr>
        `;
    });

    let content = `
        <h1>RABIA BLESSING</h1>
        <h2>BUILDING COMMITTEE CASH BOOK</h2>

        <div class="report-info">
            <p><b>Printed Date:</b> ${today}</p>
            <p><b>Supervisor:</b> ${safe(supervisorName())}</p>
            <p><b>Approved By:</b> ${safe(settings.approvedBy || "________________")}</p>
        </div>

        <table>
            <tr><th>Date</th><th>Details</th><th>Income</th><th>Expense</th></tr>
            ${rows || "<tr><td colspan='4'>No transactions found.</td></tr>"}
            <tr><th colspan="2">Total</th><th>${money(totalIncome)}</th><th>${money(totalExpense)}</th></tr>
        </table>

        <h3>Available Balance: ${money(totalIncome - totalExpense)}</h3>

        <div class="signatures">
            <div>Prepared By</div>
            <div>Supervisor</div>
            <div>Approved By</div>
        </div>
    `;

    printDocument("Cash Book", content);
});

/* Print Monthly Report */

$("#printMonthlyReport").click(function () {
    let month = currentMonth;
    let monthDues = dues.filter(function (d) {
        return d.month === month;
    });

    let rows = "";
    let totalDemand = 0;
    let totalReceived = 0;
    let totalRemaining = 0;

    monthDues.forEach(function (d) {
        totalDemand += Number(d.amount);
        totalReceived += Number(d.paid || 0);
        totalRemaining += remaining(d);

        rows += `
            <tr>
                <td>${safe(d.flat)}</td>
                <td>${safe(d.name)}</td>
                <td>${money(d.amount)}</td>
                <td>${money(d.paid)}</td>
                <td>${money(remaining(d))}</td>
                <td>${status(d)}</td>
            </tr>
        `;
    });

    let monthExpenses = expenses.filter(function (e) {
        return e.date.substring(0, 7) === month;
    });

    let expenseRows = "";
    let totalExpenses = 0;

    monthExpenses.forEach(function (e) {
        totalExpenses += Number(e.amount);

        expenseRows += `
            <tr>
                <td>${safe(e.date)}</td>
                <td>${safe(e.category)}</td>
                <td>${safe(e.description)}</td>
                <td>${safe(e.paidTo)}</td>
                <td>${money(e.amount)}</td>
            </tr>
        `;
    });

    let content = `
        <h1>RABIA BLESSING</h1>
        <h2>MONTHLY BUILDING COMMITTEE REPORT</h2>

        <div class="report-info">
            <p><b>Report Month:</b> ${safe(month)}</p>
            <p><b>Printed Date:</b> ${today}</p>
            <p><b>Supervisor:</b> ${safe(supervisorName())}</p>
            <p><b>Approved By:</b> ${safe(settings.approvedBy || "________________")}</p>
        </div>

        <h3>Maintenance Collection</h3>
        <table>
            <tr>
                <th>Flat</th><th>Resident</th><th>Demand</th>
                <th>Received</th><th>Remaining</th><th>Status</th>
            </tr>
            ${rows || "<tr><td colspan='6'>No maintenance records for this month.</td></tr>"}
            <tr>
                <th colspan="2">Total</th>
                <th>${money(totalDemand)}</th>
                <th>${money(totalReceived)}</th>
                <th>${money(totalRemaining)}</th>
                <th></th>
            </tr>
        </table>

        <h3 style="margin-top:30px;">Building Expenses</h3>
        <table>
            <tr><th>Date</th><th>Category</th><th>Description</th><th>Paid To</th><th>Amount</th></tr>
            ${expenseRows || "<tr><td colspan='5'>No expenses recorded for this month.</td></tr>"}
        </table>

        <h3>Total Expenses: ${money(totalExpenses)}</h3>

        <div class="signatures">
            <div>Prepared By</div>
            <div>Supervisor</div>
            <div>Approved By</div>
        </div>
    `;

    printDocument("Monthly Report", content);
});

/* First Display */

showAllData();

/* Clear All Data */

$("#clearAllData").click(function () {

    let confirmDelete = confirm(
        "Are you sure? All building records and financial history will be permanently deleted."
    );

    if (confirmDelete) {

        localStorage.removeItem("residents");
        localStorage.removeItem("dues");
        localStorage.removeItem("payments");
        localStorage.removeItem("expenses");
        localStorage.removeItem("salaries");
        localStorage.removeItem("repairs");
        localStorage.removeItem("settings");

        residents = [];
        dues = [];
        payments = [];
        expenses = [];
        salaries = [];
        repairs = [];

        settings = {
            supervisor: "",
            approvedBy: ""
        };

        $("#supervisorName").val("");
        $("#approvedBy").val("");

        showAllData();

        alert("All building data has been cleared successfully.");

    }

});