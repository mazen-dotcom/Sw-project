const registerForm = document.getElementById('registerForm');
const nameInput = document.getElementById('name');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const confirmInput = document.getElementById('confirmPassword');
const changemesage = document.getElementById('validation-message');
const alertValidation = document.getElementById('alertValidation');
const alertDuplicate = document.getElementById('alertDuplicate');
const alertSuccess = document.getElementById('alertSuccess');

function clearAlerts() {
    alertValidation.classList.remove('show');
    alertDuplicate.classList.remove('show');
    alertSuccess.classList.remove('show');
    [nameInput, emailInput, passwordInput, confirmInput].forEach((el) => el.classList.remove('invalid'));
}

function triggerFlow(type) {
    clearAlerts();
    if (type === 'invalid') {
        nameInput.value = '';
        emailInput.value = 'invalid-email';
        passwordInput.value = '123';
        confirmInput.value = '456';
        [nameInput, emailInput, passwordInput, confirmInput].forEach((el) => el.classList.add('invalid'));
        alertValidation.classList.add('show');
    } else if (type === 'duplicate') {
        nameInput.value = 'Hassan Mourad';
        emailInput.value = 'hassan.mourad@university.edu';
        passwordInput.value = 'SecurePass#2026';
        confirmInput.value = 'SecurePass#2026';
        emailInput.classList.add('invalid');
        alertDuplicate.classList.add('show');
    } else if (type === 'success') {
        nameInput.value = 'Hassan Mourad';
        emailInput.value = 'hassan.mourad@university.edu';
        passwordInput.value = 'SecurePass#2026';
        confirmInput.value = 'SecurePass#2026';
        alertSuccess.classList.add('show');
    }
}

registerForm.addEventListener('submit',async (e) => {
    e.preventDefault();
    clearAlerts();
    if (
        !nameInput.value.trim() ||
        !emailInput.value.trim() ||
        !passwordInput.value.trim() ||
        passwordInput.value !== confirmInput.value
    ) {
        if (!nameInput.value.trim()) nameInput.classList.add('invalid');
        if (!emailInput.value.trim()) emailInput.classList.add('invalid');
        if (!passwordInput.value.trim() || passwordInput.value !== confirmInput.value) {
            passwordInput.classList.add('invalid');
            confirmInput.classList.add('invalid');
        }
        alertValidation.classList.add('show');
        return;
    }
    const response = await fetch('http://localhost:3001/api/register', {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            username: nameInput.value.trim(),
            email: emailInput.value.trim(),
            password: passwordInput.value.trim(),
        })
    });
    const data = await response.json();
    if (!data.success) {

        if (data.message === "wrong on data format") {
            changemesage.innerHTML = data.message;
            alertValidation.classList.add("show");

        } else if (data.message === "Email already exists") {
            alertDuplicate.classList.add("show");

        } else if (data.message === "error creating user") {
            changemesage.innerHTML = data.message;
            alertValidation.classList.add("show");
        }
    }
     if(data.userid) {
         alertSuccess.classList.add('show');
         document.cookie = `userId=${data.userid}; Path=/; Max-Age=3600; SameSite=Lax`;
         window.location.href = `http://localhost:3001/dashboard`;

     }
});