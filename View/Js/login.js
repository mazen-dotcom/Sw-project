const loginForm = document.getElementById('loginForm');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const alertMissing = document.getElementById('alertMissing');
const alertInvalid = document.getElementById('alertInvalid');

function clearAlerts() {
    alertMissing.classList.remove('show');
    alertInvalid.classList.remove('show');
    emailInput.classList.remove('invalid');
    passwordInput.classList.remove('invalid');
}

function triggerFlow(type) {
    clearAlerts();
    if (type === 'missing') {
        emailInput.value = '';
        passwordInput.value = '';
        emailInput.classList.add('invalid');
        passwordInput.classList.add('invalid');
        alertMissing.classList.add('show');
    } else if (type === 'invalid') {
        emailInput.value = 'visitor@university.edu';
        passwordInput.value = 'wrong_password';
        emailInput.classList.add('invalid');
        passwordInput.classList.add('invalid');
        alertInvalid.classList.add('show');
    } else if (type === 'valid') {
        emailInput.value = 'hassan.mourad@university.edu';
        passwordInput.value = 'SecurePass#2026';
        window.location.href = 'global_app_shell.html';
    }
}
// login part
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlerts();
    if (!emailInput.value.trim() || !passwordInput.value.trim()) {
        if (!emailInput.value.trim()) emailInput.classList.add('invalid');
        if (!passwordInput.value.trim()) passwordInput.classList.add('invalid');
        alertMissing.classList.add('show');
        return;
    }
    const response = await fetch("http://localhost:3001/api/login", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            email: emailInput.value.trim(),
            password: passwordInput.value.trim(),
        })
    });
    const data = await response.json();

    if (data.userid) {
        document.cookie = `userId=${data.userid}; Path=/; Max-Age=3600; SameSite=Lax`;
        window.location.href = 'put the dashboard route';
    } if(data.success === false){
        alertInvalid.classList.add('show');
    }

});
