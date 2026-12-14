Feature: Registro de usuarios
  Como visitante quiero crear una cuenta para apuntarme a quedadas.

  Scenario: Me registro y puedo entrar con mi cuenta
    Given I open the registration page
    When I register through the form with a new username and the password "Azqw4321"
    Then I should be on the login page
    And I should see the toast "Cuenta creada"
    When I log in with the new account
    Then I should see the profile page of the new account

  Scenario: Una contraseña corta se marca en su campo
    Given I open the registration page
    When I register through the form with a new username and the password "corta"
    Then the field "Contraseña" should show the error "La contraseña debe tener al menos 8 caracteres."

  Scenario: Un nombre de usuario ya registrado muestra el error del servidor
    Given I open the registration page
    When I register through the form with the existing username "demo"
    Then the field "Nombre de usuario" should show the error "Ese nombre de usuario o correo ya está registrado."
    And I should still be on the registration page

  Scenario: El registro se completa solo con el teclado
    Given I open the registration page
    When I fill the registration form using only the keyboard
    Then I should be on the login page
