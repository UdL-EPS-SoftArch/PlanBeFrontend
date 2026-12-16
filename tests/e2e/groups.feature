Feature: Grupos
  In order to organize meetups for specific communities
  As a signed-in user
  I want to create, view, update, and delete groups

  Background:
    Given I am signed in as a group owner

  Scenario: Crear un grupo con datos válidos
    When I open the page "/groups/new"
    Then I should see the group creation form
    When I fill the group form with valid data
    And I submit the group form
    Then I should be on the created group detail page
    And I should see the created group name

  Scenario: Ver la lista de mis grupos
    Given I have created a group
    When I open the page "/me/groups"
    Then I should see my groups list
    And I should see the created group in my groups

  Scenario: Actualizar un grupo
    Given I have created a group
    When I open the group detail page
    And I click the edit group button
    Then I should see the group edit form
    When I update the group name and description
    And I submit the group form
    Then I should see the updated group name and description

  Scenario: Eliminar un grupo
    Given I have created a group
    When I open the group detail page
    And I delete the group
    Then I should be redirected to my groups page
    And I should not see the deleted group

  Scenario: Buscar grupos por propietario
    Given I have created a group
    When I search groups by my username
    Then I should find the created group

  Scenario: Buscar grupos por nombre
    Given I have created a group with a unique name
    When I search groups by that name
    Then I should find the created group

  Scenario: Un usuario anónimo ve los grupos públicos
    Given I am not signed in
    When I open the page "/groups"
    Then I should see the groups list heading
    And I should not see the "Crear grupo" button in the header actions

  Scenario: El detalle del grupo muestra la insignia de visibilidad y el avatar
    Given I have created a group
    When I open the group detail page
    Then I should see the group visibility badge
    And I should see the group avatar or initials

  Scenario: Buscar grupos por nombre desde el listado
    Given I have created a group with a unique name
    When I open the groups list page
    And I search for the created group name
    Then I should find the created group in the search results

  Scenario: Crear un grupo con avatar muestra el avatar en el detalle
    Given I am signed in as a group owner
    When I open the page "/groups/new"
    Then I should see the group creation form
    When I fill the group form with valid data and an avatar URL
    And I submit the group form
    Then I should be on the created group detail page
    And I should see the created group avatar

  Scenario: Crear un grupo sin nombre muestra error de validación
    Given I am signed in as a group owner
    When I open the page "/groups/new"
    Then I should see the group creation form
    When I submit the group form without a name
    Then I should see the validation error "El nombre es obligatorio"

  Scenario: El detalle del grupo lista los miembros activos con sus roles y estados
    Given I have created a group
    And I have added active members to the group
    When I open the group detail page
    Then I should see the active members list
    And each member should show their role badge
    And each member should show their status badge

  Scenario: El OWNER puede cambiar el rol de un miembro
    Given I have created a group
    And I have added an active member to the group
    When I open the group detail page
    And I change the member role to "ADMIN"
    Then the member should show the "ADMIN" role badge

  Scenario: El OWNER puede expulsar a un miembro
    Given I have created a group
    And I have added an active member to the group
    When I open the group detail page
    And I expel the member
    Then the member should no longer be in the active members list

  Scenario: El OWNER no puede quitarse su propio rol sin transferir la propiedad
    Given I have created a group
    And I am an active member of the group
    When I open the group detail page
    And I try to change my own role from "OWNER" to "ADMIN"
    Then I should see an error message

  Scenario: Las acciones de miembro solo son visibles para OWNER y ADMIN
    Given I have created a group
    And I have added an active member to the group
    And another user is a regular member of the group
    When the regular member opens the group detail page
    Then they should not see member action controls

